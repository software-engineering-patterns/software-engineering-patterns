---
title: स्ट्रिंगली टाइप्ड
slug: स्ट्रिंगली-टाइप्ड
category: anti-patterns
kind: anti-pattern
summary: जिन मानों की संरचना, नियम, या विकल्पों का एक निश्चित सेट है उन्हें सादे strings के रूप में पास किया जाता है, इसलिए type सिस्टम ग़लतियाँ नहीं पकड़ सकता और हर उपभोक्ता को उन्हें फिर से parse और validate करना होगा।
aliases:
  - स्ट्रिंगली टाइप्ड
  - स्ट्रिंग-टाइप्ड कोड
  - स्ट्रिंग टाइपिंग
  - जादुई स्ट्रिंग
  - Stringly Typed
  - Stringly-typed code
  - String typing
  - Magic strings
tags:
  - type-safety
  - domain-modeling
  - typescript
  - maintainability
related:
  - प्रिमिटिव-ऑब्सेशन
  - वैल्यू-ऑब्जेक्ट
  - ब्रांडेड-टाइप
  - पार्स-करें-वैलिडेट-नहीं
  - बीजगणितीय-डेटा-टाइप
  - प्रिमिटिव-को-ऑब्जेक्ट-से-बदलें
  - स्मार्ट-कंस्ट्रक्टर
  - मैजिक-नंबर
---
# स्ट्रिंगली टाइप्ड

## सारांश

stringly typed कोड `string` का उपयोग वहाँ करता है जहाँ एक अधिक विशिष्ट type होना चाहिए: order स्थितियाँ, currency codes, identifiers, तिथियाँ, धन राशियाँ, event नाम, configuration keys, यहाँ तक कि comma-separated text के रूप में encoded सूचियाँ। इनमें से हर एक के नियम हैं (मानों का एक निश्चित सेट, एक format, एक अर्थ जो अन्य strings से भिन्न है), लेकिन सादे strings के रूप में वे compiler की नज़र में अदला-बदली योग्य हैं। typos compile होते हैं, arguments चुपचाप बदल जाते हैं, और parsing और validation कोड हर उस स्थान पर डुप्लिकेट होता है जहाँ मान का उपयोग होता है।

## अन्य नाम

यह शब्द “strongly typed” पर एक शब्द-खेल है ([strong and weak typing](https://en.wikipedia.org/wiki/Strong_and_weak_typing) देखें)। Jeff Atwood ने अपनी 2012 की Coding Horror post “New Programming Jargon” में “Stringly Typed” शामिल किया, Stack Exchange network से समुदाय-योगदानित शब्दों की एक सूची, प्रविष्टि का श्रेय Mark Simpson को देते हुए। एक निकट संबंधित विचार [magic string](https://en.wikipedia.org/wiki/Magic_string) है: कोड में बिखरा विशेष अर्थ वाला एक literal, एक [मैजिक नंबर](../मैजिक-नंबर/) का string समकक्ष।

## लक्षण

- **functions जिनके parameters सभी strings हैं।** `createShipment(orderId: string, carrier: string, service: string, weight: string, shipDate: string)`।
- **एक ही literal कई स्थानों पर टाइप किया।** `"pending_payment"` बीस files में दिखता है, और उनमें से एक `"pending-payment"` कहती है।
- **हर उपयोग पर parsing।** हर उपभोक्ता में `parseFloat(order.total)`, `new Date(sub.renewsAt)`, `tags.split(",")` दोहराए गए।
- **strings के अंदर encoded संरचना।** एक address key के लिए `"US:CA:94107"`, roles के लिए `"admin|billing|support"`, `"2026-Q4"` जिसे कोई hyphen पर विभाजित करता है।
- **बदले-argument bugs।** एक ग्राहक ID वहाँ पास किया गया जहाँ एक order ID अपेक्षित था, केवल production में पकड़ा गया क्योंकि दोनों `string` हैं।
- **एक डिफ़ॉल्ट branch के साथ strings पर switches जो typos छिपाती है।** एक `default: break;` के साथ `switch (event.type)` जो चुपचाप `"order.shiped"` को अनदेखा करता है।
- **objects के रूप में उपयोग की dictionaries।** एक ज्ञात आकार वाले data के लिए `Record<string, string>`, `settings["retryCount"]` से पढ़ा।

## कारण

- **strings सबसे कम सामान्य हर हैं।** HTTP, JSON (JavaScript Object Notation), CSV, environment variables, और database columns सभी आपको strings देते हैं, और सबसे कम प्रतिरोध का पथ उन्हें strings के रूप में रखना है।
- **types औपचारिकता जैसे लगते हैं।** “बस एक स्थिति” के लिए एक union या एक value object घोषित करना उस समय अति लगता है।
- **संरचना की देर से खोज।** एक field मुक्त text के रूप में शुरू होता है, फिर नियम प्राप्त करता है (“इन पाँच में से एक होना चाहिए”), और कोई इसके type पर फिर से विचार नहीं करता।
- **serialization formats अंदर लीक होते हैं।** JSON payload का आकार domain model का आकार बन जाता है।
- **dynamic-भाषा आदतें।** static types के बिना भाषाओं में, सब कुछ के लिए strings कम लागत लेते हैं, और आदत TypeScript में चली जाती है।
- **लक्ष्य के रूप में लचीलापन।** “हमें बाद में नई स्थितियों की ज़रूरत हो सकती है, इसलिए इसे एक string रखें” ज्ञात सुरक्षा को काल्पनिक लचीलेपन से बदलता है।

## परिणाम

- **ग़लतियाँ compile होती हैं।** एक ग़लत वर्तनी वाली स्थिति, एक बदला ID, या एक lowercase currency code type जाँच पास करता है और runtime पर विफल होता है, या बदतर, विफल नहीं होता और बुरा data संग्रहीत करता है।
- **validation डुप्लिकेट और असंगत है।** हर उपभोक्ता format जाँचता है (या जाँचना भूल जाता है), और जाँचें अलग हो जाती हैं।
- **refactoring खोज और बदलाव है।** एक स्थिति का नाम बदलने का मतलब एक literal के लिए grep करना और उम्मीद करना है कि आपने हर रूपांतर पाया, जिनमें concatenation द्वारा बनाए गए भी शामिल हैं।
- **खोया IDE (integrated development environment) समर्थन।** कोई autocompletion नहीं, कोई “find all references” नहीं, कोई exhaustiveness जाँच नहीं।
- **परिशुद्धता और locale bugs।** `"19.99"` के रूप में धन `parseFloat` से गुज़रता है, floating-point rounding उठाता है, और एक locale में फिर से टूटता है जो `"19,99"` लिखता है।
- **सुरक्षा छेद।** संरचना ले जाने वाले strings, जैसे SQL टुकड़े, file paths, या HTML, जब typed भागों से बनाने के बजाय जोड़े जाते हैं तो injection को आमंत्रित करते हैं।

## उदाहरण

एक fulfillment सर्विस shipments बनाती है और order events पर प्रतिक्रिया करती है। सब कुछ एक string है।

```typescript
interface Shipment {
  orderId: string;
  carrier: string; // "ups" | "fedex" | "usps" ... by convention
  service: string; // "ground" | "2day" | "overnight"
  weightKg: string;
  shipDate: string; // "YYYY-MM-DD", hopefully
  status: string;
}

declare const db: { insertShipment(s: Shipment): Promise<void>; customerForOrder(orderId: string): Promise<string> };
declare const notify: (customerId: string, template: string) => Promise<void>;

export async function createShipment(orderId: string, customerId: string, carrier: string, service: string, weight: string, shipDate: string) {
  if (!["ups", "fedex", "usps"].includes(carrier.toLowerCase())) throw new Error("bad carrier");
  const kg = parseFloat(weight);
  if (Number.isNaN(kg)) throw new Error("bad weight");
  await db.insertShipment({ orderId, carrier: carrier.toLowerCase(), service, weightKg: String(kg), shipDate, status: "created" });
  await notify(customerId, "shipment_created");
}

export async function onOrderEvent(event: { type: string; orderId: string }) {
  switch (event.type) {
    case "order.paid":
      // Arguments in the wrong order: customer ID and order ID are both strings.
      await createShipment(await db.customerForOrder(event.orderId), event.orderId, "UPS", "2-day", "1.5", "12/11/2026");
      break;
    case "order.canceld": // typo: never matches
      break;
    default:
      break;
  }
}
```

यह बिना चेतावनी के compile होता है, और इसमें चार bugs हैं। ग्राहक और order IDs बदले हुए हैं। सर्विस `"2-day"` उस `"2day"` से मेल नहीं खाती जिसकी carrier एकीकरण अपेक्षा करता है। तिथि US महीना/दिन format में है, उस ISO 8601 format में नहीं जो database column मानता है। और रद्द orders कभी संभाले नहीं जाते, क्योंकि `"order.canceld"` कभी वास्तविक event type से मेल नहीं खाता। हर bug एक ग्राहक द्वारा पाया जाएगा।

## रीफ़ैक्टर किया गया समाधान

हर अवधारणा को एक type दें जो इसके नियमों को encode करे, और strings को उन types में एक बार, सिस्टम के किनारे पर बदलें। अंदर, कोड केवल सटीक types के साथ काम करता है। यह रोज़मर्रा के मानों पर लागू [पार्स करें, वैलिडेट नहीं](../पार्स-करें-वैलिडेट-नहीं/) है।

**बंद सेट literal unions बनते हैं।** TypeScript string literal unions wire format को पठनीय रखते हुए आपको autocompletion और exhaustiveness जाँच देते हैं।

**identifiers branded types बनते हैं।** एक [ब्रांडेड टाइप](../ब्रांडेड-टाइप/) एक string में एक compile-time tag जोड़ता है, इसलिए `OrderId` और `CustomerId` को बदला नहीं जा सकता, बिना runtime लागत के।

**संरचित मान objects बनते हैं।** वज़न, तिथियाँ, और धन [वैल्यू ऑब्जेक्ट](../वैल्यू-ऑब्जेक्ट/) या उचित built-in types बनते हैं, एक [स्मार्ट कंस्ट्रक्टर](../स्मार्ट-कंस्ट्रक्टर/) के ज़रिए बनाए गए जो अमान्य input को अस्वीकार करता है।

**event types एक discriminated union बनते हैं**, एक [बीजगणितीय डेटा टाइप](../बीजगणितीय-डेटा-टाइप/), ताकि compiler हर मामला जाने।

```typescript
type Brand<T, B extends string> = T & { readonly __brand: B };
export type OrderId = Brand<string, "OrderId">;
export type CustomerId = Brand<string, "CustomerId">;

export const carriers = ["ups", "fedex", "usps"] as const;
export type Carrier = (typeof carriers)[number];
export type ServiceLevel = "ground" | "two-day" | "overnight";

export interface Weight { readonly grams: number }
export type IsoDate = Brand<string, "IsoDate">; // YYYY-MM-DD

export type ParseResult<T> = { ok: true; value: T } | { ok: false; error: string };

export function parseCarrier(raw: string): ParseResult<Carrier> {
  const v = raw.trim().toLowerCase();
  return (carriers as readonly string[]).includes(v) ? { ok: true, value: v as Carrier } : { ok: false, error: `unknown carrier "${raw}"` };
}

export function parseWeightKg(raw: string): ParseResult<Weight> {
  const kg = Number(raw);
  return Number.isFinite(kg) && kg > 0 ? { ok: true, value: { grams: Math.round(kg * 1000) } } : { ok: false, error: `invalid weight "${raw}"` };
}

export function parseIsoDate(raw: string): ParseResult<IsoDate> {
  const valid = /^\d{4}-\d{2}-\d{2}$/.test(raw) && !Number.isNaN(Date.parse(raw));
  return valid ? { ok: true, value: raw as IsoDate } : { ok: false, error: `expected YYYY-MM-DD, got "${raw}"` };
}

type ShipmentStatus = "created" | "label-printed" | "in-transit" | "delivered";
interface Shipment { orderId: OrderId; carrier: Carrier; service: ServiceLevel; weight: Weight; shipDate: IsoDate; status: ShipmentStatus }

declare const db: { insertShipment(s: Shipment): Promise<void>; customerForOrder(id: OrderId): Promise<CustomerId>; cancelShipments(id: OrderId): Promise<void> };
type NotificationTemplate = "shipment-created" | "shipment-canceled";
declare const notify: (customerId: CustomerId, template: NotificationTemplate) => Promise<void>;

export async function createShipment(orderId: OrderId, customerId: CustomerId, carrier: Carrier, service: ServiceLevel, weight: Weight, shipDate: IsoDate) {
  await db.insertShipment({ orderId, carrier, service, weight, shipDate, status: "created" });
  await notify(customerId, "shipment-created");
}

export type OrderEvent =
  | { type: "order.paid"; orderId: OrderId; weight: Weight; shipDate: IsoDate }
  | { type: "order.canceled"; orderId: OrderId };

export async function onOrderEvent(event: OrderEvent): Promise<void> {
  switch (event.type) {
    case "order.paid": {
      const customerId = await db.customerForOrder(event.orderId);
      // Swapping orderId and customerId here is now a compile error.
      await createShipment(event.orderId, customerId, "ups", "two-day", event.weight, event.shipDate);
      return;
    }
    case "order.canceled":
      await db.cancelShipments(event.orderId);
      return;
    default: {
      const unreachable: never = event; // adding an event type without handling it fails to compile
      throw new Error(`unhandled event ${JSON.stringify(unreachable)}`);
    }
  }
}

// Usage at the boundary, where raw strings arrive from a message queue.
const weight = parseWeightKg("1.5");
const date = parseIsoDate("2026-12-11");
if (weight.ok && date.ok) {
  await onOrderEvent({ type: "order.paid", orderId: "ord_9QX2" as OrderId, weight: weight.value, shipDate: date.value });
}
```

मूल से सभी चार bugs अब compile त्रुटियाँ हैं या सीमा पर अस्वीकृत हैं। wire format stringly रह सकता है (JSON के पास कोई अन्य विकल्प नहीं), लेकिन strings parser पर रुक जाते हैं। एक वास्तविक सर्विस में, संदेश उपभोक्ता पर एक schema validation library सीधे `OrderEvent` मान उत्पन्न करेगी।

जब आप यह TypeScript में करते हैं तो कुछ चुनाव आते हैं:

- **unions या enums?** string literal unions compile समय पर मिट जाते हैं, स्वयं के रूप में serialize होते हैं, और JSON के साथ अच्छी तरह काम करते हैं। TypeScript `enum` घोषणाएँ runtime objects उत्पन्न करती हैं और कुछ आश्चर्यजनक व्यवहार रखती हैं, इसलिए कई टीमें एक `const` array और एक व्युत्पन्न union पसंद करती हैं, जैसा ऊपर `carriers` के साथ, जो आपको validation के लिए एक runtime सूची भी देता है।
- **brands केवल compile-time हैं।** `"ord_9QX2" as OrderId` जैसा एक cast जाँच को bypass करता है, इसलिए casts को parsers और परीक्षण fixtures के अंदर रखें। अगर एक identifier का एक format नियम भी है, तो cast करने से पहले इसे parser में जाँचें।
- **runtime जाँचें अभी भी मायने रखती हैं।** program चलने पर types ग़ायब हो जाते हैं। बाहर से आने वाली कोई भी चीज़ (HTTP bodies, queue संदेश, environment variables, database rows) एक parser से गुज़रनी चाहिए, अन्यथा types एक विनम्र कल्पना हैं।
- **value object को छोटा रखें।** grams और कुछ रूपांतरण methods के साथ एक `Weight` काफ़ी है। लक्ष्य अमान्य मानों को अप्रतिनिधित्व योग्य बनाना है, एक units library बनाना नहीं।

बदलाव क्रमिक रूप से करें। उस अवधारणा से शुरू करें जो सबसे अधिक bugs पैदा करती है, अक्सर identifiers या स्थितियाँ। type प्रस्तुत करें, एक call site पर [प्रिमिटिव को ऑब्जेक्ट से बदलें](../प्रिमिटिव-को-ऑब्जेक्ट-से-बदलें/) का उपयोग करें, फिर compiler को आपको बाक़ी तक ले जाने दें। TypeScript के [template literal types](https://www.typescriptlang.org/docs/handbook/2/template-literal-types.html) संरचित strings को भी type कर सकते हैं, जैसे `` `order.${"paid" | "canceled"}` ``, जब एक string format वास्तव में सही प्रतिनिधित्व है।

## कब उपयोग करें

सादे strings कुछ स्थितियों में एक उचित चुनाव हैं:

- **वास्तव में मुक्त-रूप पाठ।** उपयोगकर्ताओं द्वारा दर्ज किए नाम, विवरण, टिप्पणियाँ, और पते के पास मानों का कोई बंद सेट नहीं। उन्हें लपेटना कुछ नहीं जोड़ता।
- **सीरियलाइज़ेशन सीमा पर।** वायर फ़ॉर्मेट, डेटाबेस कॉलम, और लॉग पंक्तियाँ स्वभाव से स्ट्रिंग हैं। उन्हें वहाँ स्ट्रिंग के रूप में रखें, और अंदर आते ही तुरंत बदलें।
- **किसी और द्वारा नियंत्रित खुले सेट।** टैग, एक दूरस्थ सेवा से फ़ीचर-फ़्लैग नाम, या व्यापारियों द्वारा परिभाषित उत्पाद विशेषताएँ वैध रूप से असीमित हो सकती हैं। फ़ॉर्मेट सत्यापित करें, लेकिन पूरा सेट जानने का दिखावा न करें।
- **फेंकने योग्य स्क्रिप्ट।** एक बार का माइग्रेशन जो एक सीएसवी पढ़ता है और इसे कहीं और लिखता है उसे एक डोमेन मॉडल की ज़रूरत नहीं।
- **डायनेमिक सिस्टम के साथ अंतर-संचालन।** कुछ प्लगइन या स्क्रिप्टिंग इंटरफ़ेस डिज़ाइन से स्ट्रिंग का आदान-प्रदान करते हैं; उन्हें एक एडैप्टर में सीमित रखें।

## कब उपयोग न करें

- **जब मान के पास विकल्पों का एक निश्चित सेट है।** स्थितियाँ, roles, currencies, और event types unions या enumerations में होने चाहिए।
- **जब मान का एक format है।** तिथियाँ, emails, phone numbers, postal codes, और धन को एक type चाहिए जो वैधता की गारंटी दे।
- **जब कई string parameters साथ-साथ बैठते हैं।** जो identifiers बदले जा सकते हैं उन्हें अलग types होना चाहिए।
- **जब string संरचना encode करता है।** अगर आप भाग निकालने के लिए इसे split, slice, या regex करते हैं, तो यह उन भागों वाला एक object होना चाहिए।
- **जब आप इस पर switch करते हैं।** strings पर एक switch एक exhaustive union का हक़दार है ताकि नए मामले भूले न जा सकें।
- **जब यह एक query, एक path, या markup में बहता है।** injection से बचने के लिए इन्हें typed भागों से बनाएँ।

## संबंधित पैटर्न

- [प्रिमिटिव ऑब्सेशन](../प्रिमिटिव-ऑब्सेशन/): domain अवधारणाओं के लिए primitives का उपयोग करने का व्यापक code smell; stringly typed कोड इसका सबसे सामान्य और सबसे चरम रूप है।
- [वैल्यू ऑब्जेक्ट](../वैल्यू-ऑब्जेक्ट/): क्लासिक प्रतिस्थापन, एक छोटा अपरिवर्तनीय object जो अपना validation और व्यवहार ले जाता है।
- [ब्रांडेड टाइप](../ब्रांडेड-टाइप/): identifiers और formatted strings के लिए एक हल्का compile-time भेद।
- [पार्स करें, वैलिडेट नहीं](../पार्स-करें-वैलिडेट-नहीं/): strings को एक बार, सीमा पर, सटीक types में बदलें।
- [स्मार्ट कंस्ट्रक्टर](../स्मार्ट-कंस्ट्रक्टर/): factory function जो गारंटी देता है कि केवल वैध मान मौजूद हैं।
- [बीजगणितीय डेटा टाइप](../बीजगणितीय-डेटा-टाइप/): exhaustiveness जाँच के साथ events और स्थितियों के लिए discriminated unions।
- [प्रिमिटिव को ऑब्जेक्ट से बदलें](../प्रिमिटिव-को-ऑब्जेक्ट-से-बदलें/): वह refactoring जो एक string field को एक उचित type पर ले जाती है।
- [मैजिक नंबर](../मैजिक-नंबर/): संख्यात्मक भाई-बहन, कोड में बिखरे अस्पष्ट literals।

## संदर्भ और आगे पढ़ने के लिए

- Jeff Atwood, “New Programming Jargon”, Coding Horror, 2012। <https://blog.codinghorror.com/new-programming-jargon/>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018। Primitive Obsession smell और Replace Primitive with Object refactoring का वर्णन करता है। <https://refactoring.com/catalog/replacePrimitiveWithObject.html>
- Alexis King, “Parse, don't validate”, 2019। <https://lexi-lambda.github.io/blog/2019/11/05/parse-don-t-validate/>
- Scott Wlaschin, *Domain Modeling Made Functional*, Pragmatic Bookshelf, 2018। दिखाता है कि types के साथ domains को कैसे model करें ताकि अमान्य स्थितियों का प्रतिनिधित्व न हो सके।
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003। Value Objects का मूल विवेचन।
- TypeScript Handbook, “Template Literal Types”। <https://www.typescriptlang.org/docs/handbook/2/template-literal-types.html>
- TypeScript Handbook, “Narrowing”, discriminated unions और exhaustiveness जाँच सहित। <https://www.typescriptlang.org/docs/handbook/2/narrowing.html>
- Wikipedia, “Magic string”। <https://en.wikipedia.org/wiki/Magic_string>
- Wikipedia, “Strong and weak typing”। <https://en.wikipedia.org/wiki/Strong_and_weak_typing>
