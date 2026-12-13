---
title: पब्लिश्ड लैंग्वेज
slug: पब्लिश्ड-लैंग्वेज
category: domain-driven-design
kind: pattern
summary: bounded contexts के बीच जानकारी एक सुप्रलेखित, साझा भाषा में आदान-प्रदान करें जिसमें और जिससे हर पक्ष अनुवाद करता है, किसी एक संदर्भ के आंतरिक मॉडल के बजाय।
aliases:
  - प्रकाशित भाषा
  - पब्लिश्ड लैंग्वेज
  - पीएल
  - Published Language
  - PL
tags:
  - domain-driven-design
  - strategic-design
  - context-mapping
  - integration
  - schemas
related:
  - ओपन-होस्ट-सर्विस
  - एंटी-करप्शन-लेयर
  - कन्फ़ॉर्मिस्ट
  - कैनोनिकल-डेटा-मॉडल
  - कॉन्टेक्स्ट-मैप
  - टॉलरेंट-रीडर
  - डोमेन-इवेंट
  - कंज़्यूमर-ड्रिवन-कॉन्ट्रैक्ट
---
# पब्लिश्ड लैंग्वेज

## सारांश

एक Published Language [बाउंडेड कॉन्टेक्स्ट](../बाउंडेड-कॉन्टेक्स्ट/) के बीच domain जानकारी के आदान-प्रदान के लिए एक प्रलेखित, साझा प्रारूप है। हर संदर्भ अपना आंतरिक मॉडल रखता है और अपनी सीमा पर प्रकाशित भाषा में और उससे अनुवाद करता है। भाषा iCalendar या HL7 FHIR जैसा एक उद्योग मानक हो सकती है, या एक जिसे आपका संगठन परिभाषित करता है और जिसका स्वामी है, जैसे event schemas का एक versioned समूह। किसी भी तरह, यह लिखी गई, versioned, और किसी एक टीम के कोड से स्वतंत्र है।

## अन्य नाम

पीएल (PL), अधिकतर [कॉन्टेक्स्ट मैप](../कॉन्टेक्स्ट-मैप/) diagrams पर, जहाँ यह अक्सर OHS ([ओपन होस्ट सर्विस](../ओपन-होस्ट-सर्विस/)) के बगल में दिखता है।

## उद्देश्य

दो या अधिक bounded contexts को संचार का एक साझा माध्यम दें जो सटीक, प्रलेखित, और स्थिर हो, ताकि अनुवाद प्रति संदर्भ एक बार एक ज्ञात भाषा में हो, संदर्भों की प्रति जोड़ी एक बार एक-दूसरे के आंतरिक मॉडलों में नहीं।

## समस्या

एक logistics कंपनी तीन सिस्टम चलाती है जो shipments की परवाह करते हैं: booking संदर्भ जहाँ ग्राहक shipments बनाते हैं, routing संदर्भ जो truck legs की योजना बनाता है, और billing संदर्भ जो ग्राहकों को invoice करता है। शुरुआत में, booking ने बस अपनी `Shipment` class को JSON में serialize किया और दूसरों को post किया। routing और billing ने उस JSON को parse करने के लिए हर एक ने कोड लिखा।

फिर booking ने एक refactoring के दौरान `weight` का नाम `grossWeightKg` कर दिया। routing रात 2 बजे टूट गया। billing नहीं टूटा, लेकिन चुपचाप हर shipment को शून्य वज़न पर invoice करने लगा, क्योंकि उसका parser अनुपस्थित fields को शून्य पर डिफ़ॉल्ट करता था। किसी ने नहीं लिखा था कि संदेश का क्या मतलब है, कौन से fields आवश्यक थे, या वे किन इकाइयों का उपयोग करते थे। “एकीकरण प्रारूप” वह था जो booking की class उस सप्ताह दिखती थी।

अब एक चौथे संदर्भ, customs, को shipment डेटा चाहिए, और एक बाहरी भागीदार भी चाहता है। booking के आंतरिक मॉडल को उन्हें कॉपी करना सभी चारों को एक टीम की refactoring समय-सारणी से बाँध देगा। सिस्टमों की हर जोड़ी से अपने प्रारूप पर सहमत होने को कहना प्रारूपों का एक जाल बनाएगा जो सिस्टमों की संख्या के वर्ग के साथ बढ़ता है।

## संदर्भ और प्रभावी कारक

- **आंतरिक मॉडलों को स्वतंत्र रूप से विकसित होना चाहिए।** हर bounded context सीखते हुए अपने मॉडल को परिष्कृत करता है। उस मॉडल को सीधे उजागर करना हर refactoring को एक cross-team घटना बनाता है।
- **अनुवाद अपरिहार्य है।** संदर्भों के जान-बूझकर अलग मॉडल हैं, इसलिए किसी को अनुवाद करना होगा। प्रश्न यह है कि किनके बीच।
- **जोड़ी-वार प्रारूप स्केल नहीं होते।** n संदर्भों के डेटा आदान-प्रदान के साथ, जोड़ी-वार अनुवाद n वर्ग के निकट पहुँचते हैं। एक साझा hub भाषा को प्रति संदर्भ केवल एक अनुवाद चाहिए।
- **अस्पष्टता महँगी है।** इकाइयाँ, time zones, वैकल्पिकता, और पहचानकर्ता प्रारूप वास्तविक दोष पैदा करते हैं जब वे बताए जाने के बजाय निहित होते हैं।
- **मानक पहले से मौजूद हो सकते हैं।** कई domains में परिपक्व विनिमय भाषाएँ हैं। एक मौजूद होने पर अपनी गढ़ना प्रयास बर्बाद करता है और भागीदारों को सीमित करता है।
- **एक साझा भाषा स्वयं एक निर्भरता है।** इसे बदलना हर भागीदार के साथ समन्वय माँगता है, इसलिए इसे धीरे और संगत रूप से बदलना होगा।

## समाधान

एक सुप्रलेखित साझा भाषा चुनें, या डिज़ाइन करें, जो वह domain जानकारी ले जा सके जिसका संदर्भों को आदान-प्रदान करना है, और हर संदर्भ को अपनी सीमा पर उसमें और उससे अनुवाद करवाएँ। भाषा का एक घर है: एक विनिर्देश, एक schema repository, या एक मानक दस्तावेज़, किसी के स्वामित्व में और स्पष्ट रूप से versioned।

प्रतिभागी हैं:

- **Published language**: आदान-प्रदान की गई जानकारी की शब्दावली, संरचना, और अर्थ, एक विनिर्देश (JSON Schema, Protocol Buffers, Avro, XML Schema, एक OpenAPI या AsyncAPI दस्तावेज़, या एक उद्योग मानक) के रूप में लिखा, अर्थ, इकाइयों, और अपरिवर्तनीयों का वर्णन करने वाले गद्य के साथ।
- **स्वामी**: टीम या मानक निकाय जो भाषा और उसकी version policy बनाए रखता है।
- **उत्पादक**: संदर्भ जो भेजते समय अपने आंतरिक मॉडल से भाषा में अनुवाद करते हैं।
- **उपभोक्ता**: संदर्भ जो प्राप्त करते समय भाषा से अपने आंतरिक मॉडल में अनुवाद करते हैं, अक्सर एक [एंटी-करप्शन लेयर](../एंटी-करप्शन-लेयर/) में, या जो इसे एक [कन्फ़ॉर्मिस्ट](../कन्फ़ॉर्मिस्ट/) के रूप में सीधे अपनाते हैं।
- **Validators और tooling**: विनिर्देश से उत्पन्न types, runtime सत्यापन, संगतता जाँचें, और दस्तावेज़ीकरण।

Published Language भाषा के बारे में है; [ओपन होस्ट सर्विस](../ओपन-होस्ट-सर्विस/) protocol (operations और पहुँच) के बारे में है। वे अक्सर जोड़े जाते हैं: एक open host service एक published language बोलती है। लेकिन एक published language बिना किसी सर्विस के भी काम करती है, उदाहरण के लिए batches में आदान-प्रदान किए एक file प्रारूप के रूप में या एक संदेश broker पर event payloads के रूप में।

यह एक [कैनोनिकल डेटा मॉडल](../कैनोनिकल-डेटा-मॉडल/) से भी भिन्न है, एक डेटा मॉडल का उद्यम एकीकरण पैटर्न जिस पर एक संगठन के सभी applications map होते हैं। एक canonical मॉडल अक्सर पूरे उद्यम को कवर करने का लक्ष्य रखता है और एक धीमी गति वाला, सब-के-लिए-सब-कुछ schema बनने की प्रवृत्ति रखता है। एक published language विशिष्ट संदर्भों के बीच एक विशिष्ट आदान-प्रदान तक सीमित है, और उनमें से कई हो सकती हैं।

## संरचना

```mermaid
flowchart LR
    Booking["Booking context<br/>internal Shipment model"] -- translate out --> PL[("Published language<br/>shipment.booked v1<br/>schema + docs")]
    PL -- translate in --> Routing["Routing context<br/>Leg, Load"]
    PL -- translate in --> Billing["Billing context<br/>ChargeableItem"]
    PL -- translate in --> Customs["Customs context<br/>Declaration"]
    PL -- as-is --> Partner["External partner"]
```

published language बीच में एक प्रलेखित artifact के रूप में बैठती है, एक चलते घटक के रूप में नहीं। booking अपने आंतरिक `Shipment` को एक `shipment.booked` v1 संदेश में अनुवाद करता है। हर उपभोक्ता उस संदेश को अपने मॉडल में अनुवाद करता है। जब booking refactor करता है, तो केवल booking का outbound अनुवाद बदलता है। जब स्वयं भाषा को बढ़ना है, तो उसका स्वामी एक संगत तरीक़े से वैकल्पिक fields जोड़ता है या पुराने के साथ एक नया version प्रकाशित करता है।

## उदाहरण

booking टीम shipment events के लिए एक छोटी published language की स्वामी है। विनिर्देश एक साझा package में रहता है; TypeScript types और एक runtime validator इसका कोड रूप हैं। वास्तविक टीमें अक्सर दोनों को JSON Schema या Protocol Buffers से उत्पन्न करती हैं; यह हाथ से लिखा version दिखाता है कि क्या मायने रखता है।

```typescript
// @acme/shipping-language: the published language, versioned independently of any service.
export const SHIPMENT_BOOKED_V1 = "com.acme.shipping.shipment.booked.v1" as const;

/** Weights are in kilograms; dimensions in centimeters; times are ISO 8601 UTC. */
export interface ShipmentBookedV1 {
  type: typeof SHIPMENT_BOOKED_V1;
  shipmentId: string;          // "SHP-" followed by 10 digits
  bookedAt: string;
  origin: { countryCode: string; postalCode: string };      // ISO 3166-1 alpha-2
  destination: { countryCode: string; postalCode: string };
  pieces: { grossWeightKg: number; lengthCm: number; widthCm: number; heightCm: number }[];
  declaredValue?: { amount: string; currency: string };     // decimal string, ISO 4217
}

export type ValidationResult<T> = { ok: true; value: T } | { ok: false; errors: string[] };

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null;
const isPositive = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v) && v > 0;

export function parseShipmentBookedV1(input: unknown): ValidationResult<ShipmentBookedV1> {
  const errors: string[] = [];
  if (!isRecord(input)) return { ok: false, errors: ["message must be an object"] };
  if (input.type !== SHIPMENT_BOOKED_V1) errors.push(`unexpected type ${String(input.type)}`);
  if (typeof input.shipmentId !== "string" || !/^SHP-\d{10}$/.test(input.shipmentId)) errors.push("shipmentId is malformed");
  if (typeof input.bookedAt !== "string" || Number.isNaN(Date.parse(input.bookedAt))) errors.push("bookedAt must be ISO 8601");
  for (const end of ["origin", "destination"] as const) {
    const place = input[end];
    if (!isRecord(place) || typeof place.countryCode !== "string" || !/^[A-Z]{2}$/.test(place.countryCode)) {
      errors.push(`${end}.countryCode must be ISO 3166-1 alpha-2`);
    }
  }
  if (!Array.isArray(input.pieces) || input.pieces.length === 0) errors.push("pieces must be a non-empty array");
  else input.pieces.forEach((p: unknown, i) => {
    const piece = isRecord(p) ? p : undefined;
    if (!piece || !["grossWeightKg", "lengthCm", "widthCm", "heightCm"].every((k) => isPositive(piece[k]))) {
      errors.push(`pieces[${i}] needs positive weight and dimensions`);
    }
  });
  // Unknown extra fields are ignored on purpose, so the language can grow additively.
  return errors.length ? { ok: false, errors } : { ok: true, value: input as unknown as ShipmentBookedV1 };
}
```

booking संदर्भ अपने मॉडल से बाहर अनुवाद करता है। इसका आंतरिक `Shipment` pounds और inches उपयोग करता है क्योंकि इसके ग्राहक अधिकतर संयुक्त राज्य में हैं; published language को परवाह नहीं।

```typescript
import { SHIPMENT_BOOKED_V1, type ShipmentBookedV1 } from "@acme/shipping-language";

interface Parcel { weightLb: number; dimsIn: [number, number, number] }
interface Shipment {
  id: string;
  createdAt: Date;
  from: { country: string; zip: string };
  to: { country: string; zip: string };
  parcels: Parcel[];
  insuredValueCents?: number;
}

const LB_TO_KG = 0.45359237;
const IN_TO_CM = 2.54;
const round = (n: number, places = 2) => Math.round(n * 10 ** places) / 10 ** places;

export function toShipmentBookedV1(s: Shipment): ShipmentBookedV1 {
  return {
    type: SHIPMENT_BOOKED_V1,
    shipmentId: s.id,
    bookedAt: s.createdAt.toISOString(),
    origin: { countryCode: s.from.country, postalCode: s.from.zip },
    destination: { countryCode: s.to.country, postalCode: s.to.zip },
    pieces: s.parcels.map((p) => ({
      grossWeightKg: round(p.weightLb * LB_TO_KG),
      lengthCm: round(p.dimsIn[0] * IN_TO_CM, 1),
      widthCm: round(p.dimsIn[1] * IN_TO_CM, 1),
      heightCm: round(p.dimsIn[2] * IN_TO_CM, 1),
    })),
    ...(s.insuredValueCents !== undefined && {
      declaredValue: { amount: (s.insuredValueCents / 100).toFixed(2), currency: "USD" },
    }),
  };
}
```

billing संदर्भ अंदर अनुवाद करता है, एक ऐसे मॉडल में जो केवल chargeable वज़न के बारे में जानता है।

```typescript
import { parseShipmentBookedV1 } from "@acme/shipping-language";

interface ChargeableItem { shipmentRef: string; chargeableKg: number; lane: string }

const VOLUMETRIC_DIVISOR = 5000; // cm³ per kg, a common carrier convention

export function onShipmentBooked(raw: unknown): ChargeableItem {
  const parsed = parseShipmentBookedV1(raw);
  if (!parsed.ok) throw new Error(`Rejected shipment.booked message: ${parsed.errors.join("; ")}`);
  const m = parsed.value;

  const chargeableKg = m.pieces.reduce((sum, p) => {
    const volumetric = (p.lengthCm * p.widthCm * p.heightCm) / VOLUMETRIC_DIVISOR;
    return sum + Math.max(p.grossWeightKg, volumetric);
  }, 0);

  return {
    shipmentRef: m.shipmentId,
    chargeableKg: Math.ceil(chargeableKg * 2) / 2, // bill in half-kilogram steps
    lane: `${m.origin.countryCode}-${m.destination.countryCode}`,
  };
}
```

अगर booking बाद में आंतरिक रूप से metric पर स्विच करता है, तो केवल `toShipmentBookedV1` बदलता है। अगर routing को एक ख़तरनाक-माल flag चाहिए, तो भाषा स्वामी v1 में एक वैकल्पिक `dangerousGoods` field जोड़ता है, और जो उपभोक्ता अज्ञात fields को अनदेखा करते हैं वे काम करते रहते हैं।

## कब उपयोग करें

- कई संदर्भ, या बाहरी भागीदार, एक ही प्रकार की जानकारी का आदान-प्रदान करते हैं।
- आप चाहते हैं कि उत्पादक हर उपभोक्ता के साथ समन्वय किए बिना अपने आंतरिक मॉडल refactor करें।
- डेटा के अर्थ (इकाइयाँ, कोड, time zones, वैकल्पिकता) ने दोष पैदा किए हैं या कर सकते हैं।
- आदान-प्रदान के लिए एक उद्योग मानक पहले से मौजूद है: calendars, स्वास्थ्य रिकॉर्ड, वित्तीय संदेश, [electronic data interchange](https://en.wikipedia.org/wiki/Electronic_data_interchange)।
- आप [डोमेन इवेंट](../डोमेन-इवेंट/) प्रकाशित करते हैं जिनकी कई उपभोक्ता सदस्यता लेते हैं, और उन events को एक टिकाऊ अनुबंध चाहिए।
- आप एक [ओपन होस्ट सर्विस](../ओपन-होस्ट-सर्विस/) उजागर करते हैं और आपको उसके संदेशों का एक सटीक विवरण चाहिए।

## कब उपयोग न करें

- एक घनिष्ठ टीम और एक एकीकरण बिंदु वाले दो संदर्भ। एक [शेयर्ड कर्नेल](../शेयर्ड-कर्नेल/) या एक सरल सहमत प्रारूप एक औपचारिक भाषा से सस्ता हो सकता है।
- domain अभी भी अस्थिर है और कोई अभी नहीं जानता कि सही अवधारणाएँ क्या हैं। बहुत जल्दी औपचारिक बनाना अनुमानों को जमा देता है।
- आप पूरे उद्यम को एक schema में मॉडल करने के लिए प्रलोभित हैं। वह एक [कैनोनिकल डेटा मॉडल](../कैनोनिकल-डेटा-मॉडल/) है, अपनी लागतों के साथ; published languages को वास्तविक आदान-प्रदानों तक सीमित रखें।
- डेटा विशुद्ध रूप से एक bounded context के लिए आंतरिक है। आंतरिक persistence प्रारूपों को प्रकाशन की ज़रूरत नहीं।
- एक मौजूदा मानक फिट होता है लेकिन आप आराम के लिए अपना गढ़ना पसंद करेंगे। मानक अपनाना आमतौर पर लंबे समय में सस्ता है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| उत्पादक और उपभोक्ता अपने आंतरिक मॉडल स्वतंत्र रूप से विकसित करते हैं | हर संदर्भ भाषा में और उससे अनुवाद के लिए भुगतान करता है |
| अनुवाद भागीदारों के साथ रैखिक रूप से बढ़ते हैं, द्विघात रूप से नहीं | भाषा एक साझा निर्भरता बनती है जो धीरे बदलती है |
| सटीक अर्थ (इकाइयाँ, कोड, वैकल्पिकता) एकीकरण दोष घटाते हैं | एक अच्छी भाषा डिज़ाइन करने में domain विशेषज्ञता और सावधानी लगती है |
| मानक भाषाएँ भागीदारों और तैयार उपकरणों के लिए द्वार खोलती हैं | मानक बड़े, जटिल, और केवल आंशिक रूप से प्रासंगिक हो सकते हैं |
| विनिर्देश उत्पन्न types, सत्यापन, और दस्तावेज़ीकरण सक्षम करते हैं | शासन (स्वामित्व, समीक्षा, versioning) प्रक्रिया जोड़ता है |

केंद्रीय तनाव कई भागीदारों की सेवा के लिए पर्याप्त सामान्य भाषा और सटीक होने के लिए पर्याप्त विशिष्ट भाषा के बीच है। एक भाषा जो हर उपयोग को कवर करने की कोशिश करती है एक फैला हुआ, अस्पष्ट schema बन जाती है; एक जो एक अकेले उत्पादक के लिए बहुत कसकर फिट है बस उस उत्पादक का एक version संख्या वाला आंतरिक मॉडल है। हर published language को एक स्पष्ट आदान-प्रदान तक सीमित करें, अर्थ को syntax जितनी सावधानी से लिखें, और इसे योगात्मक रूप से विकसित करें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **अर्थ लिखें, केवल schema नहीं।** एक schema कहता है `grossWeightKg` एक संख्या है। दस्तावेज़ीकरण को कहना चाहिए कि यह सकल है, किलोग्राम में, प्रति piece, और शून्य से अधिक।
- **भाषा को सर्विसों से अलग version करें।** इसे अपने version संख्या के साथ अपने आप package करें, आदर्श रूप से [सिमेंटिक वर्ज़निंग](../सिमेंटिक-वर्ज़निंग/) का अनुसरण करते हुए।
- **योगात्मक बदलाव पसंद करें।** वैकल्पिक fields जोड़ें; कभी किसी मौजूदा का पुनः उपयोग न करें। उपभोक्ताओं को सहनशीलता से पढ़ना चाहिए ([टॉलरेंट रीडर](../टॉलरेंट-रीडर/) देखें)।
- **संगतता स्वचालित रूप से जाँचें।** Avro, Protocol Buffers, या JSON Schema के लिए schema registries प्रकाशन समय पर असंगत बदलावों को अस्वीकार कर सकती हैं। [कंज़्यूमर-ड्रिवन कॉन्ट्रैक्ट](../कंज़्यूमर-ड्रिवन-कॉन्ट्रैक्ट/) इस बात का प्रमाण जोड़ते हैं कि उपभोक्ता वास्तव में किस पर निर्भर हैं।
- **metadata के लिए envelopes उपयोग करें।** CloudEvents जैसे मानक event metadata (type, source, time, id) को domain payload से अलग करते हैं, जो आपकी भाषा को केंद्रित रखता है।
- **अनुवाद को किनारे पर रखें।** उत्पादक और उपभोक्ता एक समर्पित mapping module में अनुवाद करते हैं, कभी domain कोड में बिखरा नहीं।
- **एक library को भाषा न बनने दें।** उत्पन्न classes ship करना सुविधाजनक है, लेकिन विनिर्देश, package नहीं, सत्य का स्रोत है।

## ज्ञात उपयोग

- आईकैलेंडर (RFC 5545) calendar डेटा के लिए एक published language है जिसमें और जिससे अलग vendors के calendar applications अनुवाद करते हैं।
- एचएल7 FHIR `Patient` और `Observation` जैसे resources को स्वास्थ्य डेटा आदान-प्रदान के लिए एक published language के रूप में परिभाषित करता है।
- आईएसओ 20022 दुनिया भर में भुगतान सिस्टमों और बैंकों द्वारा उपयोग किए वित्तीय संदेश परिभाषित करता है।
- यूएन/EDIFACT और ANSI X12 जैसे electronic data interchange मानक लंबे समय से व्यापारिक भागीदारों के बीच published languages के रूप में काम करते आए हैं।
- क्लाउडइवेंट्स, एक Cloud Native Computing Foundation विनिर्देश, platforms में event संदेशों के envelope को मानकीकृत करता है।

## संबंधित पैटर्न

- [ओपन होस्ट सर्विस](../ओपन-होस्ट-सर्विस/): वह protocol जिसके ज़रिए एक संदर्भ पहुँच देता है; यह आमतौर पर एक published language बोलता है।
- [एंटी-करप्शन लेयर](../एंटी-करप्शन-लेयर/): जहाँ एक उपभोक्ता published language से अपने मॉडल में अनुवाद करता है।
- [कन्फ़ॉर्मिस्ट](../कन्फ़ॉर्मिस्ट/): एक उपभोक्ता जो published language को अपने मॉडल के रूप में अपनाता है; कहीं सुरक्षित जब भाषा एक सुडिज़ाइन मानक हो।
- [कैनोनिकल डेटा मॉडल](../कैनोनिकल-डेटा-मॉडल/): एक उद्यम-व्यापी साझा मॉडल; एक published language संकीर्ण है और विशेष आदान-प्रदानों तक सीमित।
- [डोमेन इवेंट](../डोमेन-इवेंट/): संदर्भ सीमाएँ पार करने वाले events एक published language के प्रमुख उम्मीदवार हैं।
- [टॉलरेंट रीडर](../टॉलरेंट-रीडर/): उपभोक्ता अनुशासन जो भाषा को किसी को तोड़े बिना बढ़ने देता है।
- [कंज़्यूमर-ड्रिवन कॉन्ट्रैक्ट](../कंज़्यूमर-ड्रिवन-कॉन्ट्रैक्ट/): tests जो प्रकट करते हैं कि उपभोक्ता भाषा के किन हिस्सों पर निर्भर हैं।
- [कॉन्टेक्स्ट मैप](../कॉन्टेक्स्ट-मैप/): जहाँ PL संबंध दर्ज किए जाते हैं।

## संदर्भ और आगे पढ़ने के लिए

- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003, अध्याय 14, “Maintaining Model Integrity”। <https://www.informit.com/store/domain-driven-design-tackling-complexity-in-the-heart-9780321125217>
- Eric Evans, *Domain-Driven Design Reference: Definitions and Pattern Summaries*, Domain Language, 2015। <https://www.domainlanguage.com/ddd/reference/>
- Vaughn Vernon, *Implementing Domain-Driven Design*, Addison-Wesley, 2013, अध्याय 3, “Context Maps”, और अध्याय 13, “Integrating Bounded Contexts”। <https://www.informit.com/store/implementing-domain-driven-design-9780321834577>
- Vlad Khononov, *Learning Domain-Driven Design*, O'Reilly Media, 2021, अध्याय 4, “Integrating Bounded Contexts”। <https://www.oreilly.com/library/view/learning-domain-driven-design/9781098100124/>
- Gregor Hohpe और Bobby Woolf, “Canonical Data Model”, *Enterprise Integration Patterns*, Addison-Wesley, 2003। <https://www.enterpriseintegrationpatterns.com/patterns/messaging/CanonicalDataModel.html>
- Microsoft, “Using domain analysis to model microservices”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/microservices/model/domain-analysis>
- B. Desruisseaux (संपादक), “Internet Calendaring and Scheduling Core Object Specification (iCalendar)”, RFC 5545, IETF, 2009। <https://www.rfc-editor.org/rfc/rfc5545>
- HL7, “FHIR”। <https://hl7.org/fhir/>
- CloudEvents विनिर्देश, Cloud Native Computing Foundation। <https://cloudevents.io/>
- Wikipedia, “ISO 20022”। <https://en.wikipedia.org/wiki/ISO_20022>
