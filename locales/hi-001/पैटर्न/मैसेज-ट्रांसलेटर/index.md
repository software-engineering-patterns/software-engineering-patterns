---
title: मैसेज ट्रांसलेटर
slug: मैसेज-ट्रांसलेटर
category: enterprise-integration
kind: pattern
summary: दो सिस्टम के बीच एक फ़िल्टर जो संदेशों को एक डेटा फ़ॉर्मेट से दूसरे में बदलता है ताकि अलग डेटा मॉडल वाले एप्लिकेशन उनका आदान-प्रदान कर सकें।
aliases:
  - मैसेज ट्रांसलेटर
  - संदेश अनुवादक
  - Message Translator
  - Transformer
  - Translator
tags:
  - messaging
  - transformation
  - integration
  - eip
related:
  - नॉर्मलाइज़र
  - कैनोनिकल-डेटा-मॉडल
  - कंटेंट-एनरिचर
  - कंटेंट-फ़िल्टर
  - एनवेलप-रैपर
  - मैसेजिंग-मैपर
  - अडैप्टर
  - एंटी-करप्शन-लेयर
---
# मैसेज ट्रांसलेटर

## सारांश

एक message translator दो एप्लिकेशन के बीच बैठता है और हर संदेश को भेजने वाले द्वारा बनाए फ़ॉर्मेट से प्राप्तकर्ता द्वारा अपेक्षित फ़ॉर्मेट में बदलता है। किसी भी एप्लिकेशन को दूसरे का डेटा मॉडल सीखना नहीं पड़ता, इसलिए हर एक अपनी शब्दावली रख सकता है और अपने कार्यक्रम पर विकसित हो सकता है। यह object-oriented [अडैप्टर](../अडैप्टर/) का messaging समकक्ष है, मेथड कॉल के बजाय गतिमान डेटा पर लागू।

## अन्य नाम

Transformer (वह शब्द जिसे Spring Integration और कई एकीकरण प्लेटफ़ॉर्म उपयोग करते हैं), Translator। extract, transform, load (ETL) टूलिंग में वही विचार बस एक रूपांतरण या मैपिंग क़दम कहलाता है।

## उद्देश्य

अलग डेटा फ़ॉर्मेट उपयोग करने वाले सिस्टम को messaging के ज़रिए संवाद करने दें, उनके बीच एक समर्पित घटक रखकर जो एक फ़ॉर्मेट को दूसरे में अनुवाद करता है।

## समस्या

आपकी कंपनी एक ऑर्डर प्रबंधन सिस्टम चलाती है जो हर नए ऑर्डर के लिए एक `OrderPlaced` इवेंट प्रकाशित करता है: JSON, camelCase फ़ील्ड नाम, integer सेंट के रूप में राशियाँ, समय क्षेत्र के साथ ISO 8601 में टाइमस्टैम्प, और ISO 3166 alpha-2 में देश कोड। आपने अभी एक तृतीय-पक्ष logistics प्रदाता के साथ अनुबंध किया है जिसका गोदाम सिस्टम एक message queue पर शिपमेंट अनुरोध स्वीकार करता है। उसका दस्तावेज़ीकरण snake_case फ़ील्ड, दो अंकों के साथ strings के रूप में दशमलव राशियाँ, `YYYYMMDD` के रूप में तिथियाँ, एक तीन-अक्षर देश कोड, और अपने SKU नंबरों के साथ पंक्ति आइटम की एक सपाट सूची माँगता है।

लुभावने शॉर्टकट दोनों चोट पहुँचाते हैं। आप ऑर्डर सिस्टम को logistics प्रदाता का फ़ॉर्मेट प्रकाशित करने के लिए बदल सकते हैं, लेकिन तब ऑर्डर सिस्टम का इवेंट स्कीमा एक विक्रेता द्वारा निर्धारित होता है, और अगला विक्रेता कुछ और चाहेगा। या आप विक्रेता से अपना फ़ॉर्मेट उपभोग करने को कह सकते हैं, जिसे वे विनम्रता से मना कर देंगे। एक तीसरा विकल्प, ऑर्डर सिस्टम के प्रकाशन कोड के अंदर रूपांतरण करना, आपकी मूल सर्विस को एक बाहरी फ़ॉर्मेट से जोड़ता है और इसका मतलब है कि एक विक्रेता बदलाव आपके सबसे महत्वपूर्ण सिस्टम का एक release मजबूर करता है।

आपको रूपांतरण को कहीं ऐसी जगह रखना है जिसका कोई भी पक्ष अपने डोमेन के हिस्से के रूप में मालिक न हो, जहाँ उसे स्वयं टेस्ट, वर्ज़न, और बदला जा सके।

## संदर्भ और प्रभावी कारक

- **हर एप्लिकेशन का अपना मॉडल है, अच्छे कारणों से।** फ़ॉर्मेट इतिहास, विक्रेताओं, और डोमेन भाषा को दर्शाते हैं। उन्हें सहमत होने के लिए मजबूर करना आमतौर पर असंभव और अक्सर अवांछनीय है।
- **एकीकरण को डोमेन कोड में लीक नहीं होना चाहिए।** विक्रेता फ़ील्ड नाम और तिथि फ़ॉर्मेट आपके ऑर्डर aggregate में नहीं आते।
- **फ़ॉर्मेट एक साथ कई स्तरों पर भिन्न हैं।** Hohpe और Woolf रूपांतरण की परतें वर्णित करते हैं: परिवहन protocol, डेटा प्रतिनिधित्व (JSON बनाम XML बनाम fixed-width text, character encodings, संपीड़न), डेटा टाइप (सेंट बनाम दशमलव, तिथि फ़ॉर्मेट, कोड सूचियाँ), और डेटा संरचनाएँ (एक नेस्टेड ऑर्डर बनाम सपाट पंक्तियाँ, एक-से-कई संबंध)।
- **मैपिंग बदलती हैं।** विक्रेता नए वर्ज़न प्रकाशित करते हैं, कोड जोड़े जाते हैं, और एक translator जो पिछले महीने सही था आज ग़लत हो सकता है।
- **अनुवाद विफल हो सकता है।** लापता फ़ील्ड, अज्ञात कोड, और सीमा से बाहर मान सामने लाए जाने चाहिए, अनुमान नहीं लगाए जाने चाहिए।
- **कई-से-कई एकीकरण विस्फोट करता है।** n सिस्टम के साथ जो हर एक सीधे हर दूसरे में अनुवाद करते हैं, आपको n×(n−1) तक translators चाहिए।

## समाधान

भेजने वाले के चैनल और प्राप्तकर्ता के चैनल के बीच एक translator रखें, एक [पाइप और फ़िल्टर](../पाइप-और-फ़िल्टर/) श्रृंखला में एक फ़िल्टर। यह सोर्स फ़ॉर्मेट में एक संदेश का उपभोग करता है, लक्ष्य फ़ॉर्मेट में एक समतुल्य संदेश बनाता है, और उसे प्रकाशित करता है। इसका एकमात्र काम [data transformation](https://en.wikipedia.org/wiki/Data_transformation_(computing)) है: यह तय नहीं करता कि संदेश कहाँ जाते हैं (वह एक [मैसेज राउटर](../मैसेज-राउटर/) है) और यह बिज़नेस नियम नहीं रखता।

प्रतिभागी हैं:

- **सोर्स चैनल और फ़ॉर्मेट**: संदेश जैसे भेजने वाला उन्हें बनाता है।
- **Translator**: सोर्स को parse करता है, जो उसे चाहिए उसे सत्यापित करता है, फ़ील्ड मैप करता है, टाइप और कोड बदलता है, संरचनाओं को फिर से आकार देता है, और परिणाम को serialize करता है।
- **लक्ष्य चैनल और फ़ॉर्मेट**: संदेश जैसे प्राप्तकर्ता उनकी अपेक्षा करता है।
- **संदर्भ डेटा** (वैकल्पिक): देश कोड या SKU cross-references जैसी कोड तालिकाएँ जिनकी मैपिंग को ज़रूरत है।
- **त्रुटि चैनल**: जहाँ अनुवाद न हो सकने वाले संदेश जाते हैं, आमतौर पर एक [अमान्य मैसेज चैनल](../अमान्य-मैसेज-चैनल/)।

translators को संकीर्ण रखें और उन्हें जोड़ें। छोटे translators की एक श्रृंखला, हर एक एक परत संभालते हुए (decode, टाइप मैप, फिर से आकार), एक बड़े से टेस्ट करना आसान है। कई विशेषीकृत रूपों की अपनी कैटलॉग प्रविष्टियाँ हैं: एक [एनवेलप रैपर](../एनवेलप-रैपर/) परिवहन आवरण जोड़ता और हटाता है, एक [कंटेंट एनरिचर](../कंटेंट-एनरिचर/) वह डेटा जोड़ता है जो सोर्स में नहीं, एक [कंटेंट फ़िल्टर](../कंटेंट-फ़िल्टर/) वह डेटा हटाता है जो लक्ष्य को नहीं देखना चाहिए, और एक [नॉर्मलाइज़र](../नॉर्मलाइज़र/) कई आने वाले फ़ॉर्मेट को मेल खाते translators पर route करता है ताकि वे सभी एक फ़ॉर्मेट में निकलें।

n×(n−1) समस्या से बचने के लिए, translators को एक [कैनोनिकल डेटा मॉडल](../कैनोनिकल-डेटा-मॉडल/) के साथ जोड़ें: हर सिस्टम एक साझा फ़ॉर्मेट में और से अनुवाद करता है, इसलिए n सिस्टम को लगभग 2n translators चाहिए।

## संरचना

```mermaid
flowchart LR
    OMS[Order management] -->|OrderPlaced v3 JSON| A[(orders.events)]
    A --> T[Message Translator]
    REF[(SKU and country<br/>reference data)] -.-> T
    T -->|shipment_request| B[(3pl.shipment-requests)]
    T -->|untranslatable| E[(3pl.invalid)]
    B --> WMS[Logistics provider WMS]
```

ऑर्डर सिस्टम अपना इवेंट अपने चैनल पर प्रकाशित करता है और उसे कोई अंदाज़ा नहीं कि एक logistics प्रदाता मौजूद है। translator सदस्यता लेता है, संदर्भ डेटा देखता है, और प्रदाता के फ़ॉर्मेट में एक शिपमेंट अनुरोध प्रकाशित करता है। जिन संदेशों का वह अनुवाद नहीं कर सकता वे कारण जोड़कर एक त्रुटि चैनल पर जाते हैं। logistics प्रदाता बदलने का मतलब एक translator बदलना है, ऑर्डर सिस्टम को छूना नहीं।

## उदाहरण

यहाँ दोनों फ़ॉर्मेट TypeScript टाइप के रूप में हैं। सोर्स आपके डोमेन का है; लक्ष्य विक्रेता के दस्तावेज़ीकरण से कॉपी किया गया है।

```typescript
// Source: our domain event.
interface OrderPlacedV3 {
  type: "OrderPlaced";
  version: 3;
  orderId: string;
  placedAt: string; // ISO 8601, e.g. "2026-03-14T09:26:53-05:00"
  customer: { name: string; email: string };
  shipTo: { line1: string; line2?: string; city: string; postalCode: string; country: string }; // alpha-2
  lines: { sku: string; quantity: number; unitPriceCents: number }[];
  currency: "USD" | "EUR" | "GBP";
}

// Target: the logistics provider's shipment request.
interface ShipmentRequest {
  client_ref: string;
  order_date: string; // YYYYMMDD
  consignee: { name: string; address: string[]; zip: string; city: string; country_iso3: string };
  items: { item_no: string; qty: number; declared_value: string }[];
  currency: string;
}
```

translator एक शुद्ध फ़ंक्शन और वह संदर्भ डेटा है जिसकी उसे ज़रूरत है। यह throw करने के बजाय एक परिणाम लौटाता है, ताकि कॉलर विफलताओं को एक सटीक कारण के साथ त्रुटि चैनल पर भेज सके।

```typescript
type TranslationResult<T> =
  | { ok: true; value: T }
  | { ok: false; reason: string };

interface ReferenceData {
  iso3For(alpha2: string): string | undefined;
  vendorItemFor(sku: string): string | undefined;
}

const formatCents = (cents: number): string => (cents / 100).toFixed(2);

function toVendorDate(iso: string): string | undefined {
  // Keep the calendar date as the customer saw it, not the UTC date.
  const match = /^(\d{4})-(\d{2})-(\d{2})T/.exec(iso);
  return match ? match[1] + match[2] + match[3] : undefined;
}

export function translateOrder(
  event: OrderPlacedV3,
  ref: ReferenceData,
): TranslationResult<ShipmentRequest> {
  const country = ref.iso3For(event.shipTo.country);
  if (!country) return { ok: false, reason: "unknown country " + event.shipTo.country };

  const orderDate = toVendorDate(event.placedAt);
  if (!orderDate) return { ok: false, reason: "unparseable placedAt " + event.placedAt };

  const items: ShipmentRequest["items"] = [];
  for (const line of event.lines) {
    const itemNo = ref.vendorItemFor(line.sku);
    if (!itemNo) return { ok: false, reason: "no vendor item for SKU " + line.sku };
    items.push({ item_no: itemNo, qty: line.quantity, declared_value: formatCents(line.unitPriceCents * line.quantity) });
  }

  const { line1, line2, city, postalCode } = event.shipTo;
  return {
    ok: true,
    value: {
      client_ref: event.orderId,
      order_date: orderDate,
      consignee: {
        name: event.customer.name,
        address: line2 ? [line1, line2] : [line1],
        zip: postalCode,
        city,
        country_iso3: country,
      },
      items,
      currency: event.currency,
    },
  };
}
```

ध्यान दें कि translator क्या छोड़ता है: ग्राहक का ईमेल। विक्रेता को इसकी ज़रूरत नहीं, इसलिए एक translator डेटा न्यूनीकरण लागू करने की एक स्वाभाविक जगह है। (जब डेटा हटाना मुख्य काम हो, तो वह एक [कंटेंट फ़िल्टर](../कंटेंट-फ़िल्टर/) है।)

शुद्ध फ़ंक्शन के चारों ओर messaging खोल पतला है। यह decode करता है, अनुवाद करता है, और या तो प्रकाशित करता है या अस्वीकार करता है:

```typescript
interface Envelope { id: string; headers: Record<string, string>; body: string }

interface Channel {
  publish(envelope: Envelope): Promise<void>;
}

export function makeTranslatorHandler(ref: ReferenceData, out: Channel, invalid: Channel) {
  return async (incoming: Envelope): Promise<void> => {
    const event = JSON.parse(incoming.body) as OrderPlacedV3;
    if (event.type !== "OrderPlaced" || event.version !== 3) {
      await invalid.publish({ ...incoming, headers: { ...incoming.headers, "x-error": "unsupported type or version" } });
      return;
    }

    const result = translateOrder(event, ref);
    if (!result.ok) {
      await invalid.publish({ ...incoming, headers: { ...incoming.headers, "x-error": result.reason } });
      return;
    }

    await out.publish({
      id: incoming.id,
      headers: { "content-type": "application/json", "correlation-id": event.orderId },
      body: JSON.stringify(result.value),
    });
  };
}
```

टेस्टिंग वहाँ है जहाँ यह संरचना फल देती है। `translateOrder` एक शुद्ध फ़ंक्शन है, इसलिए आप इसे production से पकड़े fixtures (व्यक्तिगत डेटा साफ़ करके) दे सकते हैं और अपेक्षित विक्रेता payloads से तुलना कर सकते हैं, बिना broker और बिना नेटवर्क के।

## कब उपयोग करें

- दो एप्लिकेशन को messaging के ज़रिए डेटा का आदान-प्रदान करना है और वे अलग फ़ॉर्मेट, फ़ील्ड नाम, टाइप, या कोड सूचियाँ उपयोग करते हैं।
- आप एक तृतीय-पक्ष या legacy सिस्टम एकीकृत करते हैं जिसका फ़ॉर्मेट आप नहीं बदल सकते।
- आप विक्रेता या legacy फ़ॉर्मेट को अपने डोमेन मॉडल और अपनी मूल सर्विस से बाहर रखना चाहते हैं।
- कई सिस्टम को एक-दूसरे से बात करनी है और आप मैपिंग की संख्या प्रबंधनीय रखने के लिए एक [कैनोनिकल डेटा मॉडल](../कैनोनिकल-डेटा-मॉडल/) ला रहे हैं।
- आपको एक विश्वास सीमा से बाहर जाते समय डेटा हटाना या फिर से आकार देना है।

## कब उपयोग न करें

- दोनों पक्ष पहले से एक फ़ॉर्मेट साझा करते हैं, या उनमें से एक सस्ते में दूसरे का अपना सकता है। फ़ील्ड को एक-से-एक कॉपी करने वाला translator शुद्ध ओवरहेड है।
- प्राप्तकर्ता एक [टॉलरेंट रीडर](../टॉलरेंट-रीडर/) से भेजने वाले का फ़ॉर्मेट सीधे पढ़ सकता है जो वह अनदेखा करता है जिसकी उसे ज़रूरत नहीं।
- रूपांतरण को बिज़नेस निर्णय, वर्कफ़्लो स्टेट, या कई सर्विस को कॉल चाहिए। वह एक सर्विस या [प्रोसेस मैनेजर](../प्रोसेस-मैनेजर/) में आता है, एक translator में नहीं।
- वास्तविक समस्या यह है कि दोनों मॉडल अलग चीज़ों का मतलब रखते हैं, यह नहीं कि उनकी वर्तनी अलग है। एक डोमेन को एक विदेशी मॉडल की अवधारणाओं से बचाना एक [एंटी-करप्शन लेयर](../एंटी-करप्शन-लेयर/) का काम है, जिसमें translators हो सकते हैं लेकिन जो एक डिज़ाइन सीमा है, एक पाइप घटक नहीं।
- आप एक एप्लिकेशन के अंदर डोमेन ऑब्जेक्ट और संदेशों के बीच मैप कर रहे हैं। वह एक [मैसेजिंग मैपर](../मैसेजिंग-मैपर/) है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| भेजने वाला और प्राप्तकर्ता अपने फ़ॉर्मेट रखते हैं और स्वतंत्र रूप से विकसित होते हैं | deploy, निगरानी, और वर्ज़न करने को एक और घटक |
| विक्रेता और legacy फ़ॉर्मेट डोमेन कोड से बाहर रहते हैं | जब कोई भी पक्ष अपना स्कीमा बदलता है तो मैपिंग चुपचाप बहती हैं |
| शुद्ध अनुवाद फ़ंक्शन fixtures के साथ टेस्ट करना आसान हैं | हानिकारक अनुवाद ऐसा डेटा गिरा सकते हैं जिसकी किसी को बाद में ज़रूरत हो |
| जोड़ने योग्य: छोटे translators बड़े रूपांतरणों में श्रृंखलित होते हैं | लंबी श्रृंखलाएँ latency जोड़ती हैं और debugging कठिन बनाती हैं |
| डेटा न्यूनीकरण और फ़ॉर्मेट सत्यापन के लिए एक स्वाभाविक बिंदु | संदर्भ डेटा (कोड तालिकाएँ) अपनी ताज़गी समस्याओं वाली एक निर्भरता बन जाता है |

केंद्रीय तनाव स्वतंत्रता और बहाव के बीच है। एक translator दो सिस्टम को फ़ॉर्मेट के बारे में हमेशा असहमत रहने देता है, जो ठीक वही है जो आप चाहते हैं जब आप उन्हें सहमत नहीं कर सकते या नहीं करना चाहिए। क़ीमत यह है कि translator दोनों स्कीमा का ज्ञान एन्कोड करता है, और जब कोई भी बदलता है, तो translator को भी बदलना होगा, अक्सर बिना किसी के आपको बताए। translators को छोटा और शुद्ध रखें, उन स्कीमा का वर्ज़न रखें जिन पर वे निर्भर हैं, दोनों पक्षों के विरुद्ध contract tests चलाएँ ([कंज़्यूमर-ड्रिवन कॉन्ट्रैक्ट](../कंज़्यूमर-ड्रिवन-कॉन्ट्रैक्ट/) देखें), और विफलताओं को कहीं ज़ोर से भेजें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **parsing को मैपिंग से अलग करें।** bytes को एक टाइप्ड संरचना में decode करें, फिर टाइप्ड संरचना से टाइप्ड संरचना तक मैप करें। अधिकांश बग मैपिंग में रहते हैं, और यह शुद्ध होने पर टेस्ट करना सबसे आसान है।
- **उस इनपुट को सत्यापित करें जिस पर आप निर्भर हैं।** TypeScript में, `JSON.parse` के बाद एक cast एक वादा है, जाँच नहीं। सीमा पर JSON Schema या एक रन-टाइम टाइप लाइब्रेरी जैसा एक स्कीमा सत्यापक उपयोग करें।
- **ज़ोर से और विशिष्ट रूप से विफल हों।** अनुवाद न हो सकने वाले संदेशों को एक कारण header के साथ एक त्रुटि चैनल पर route करें। लापता आवश्यक डेटा के लिए कभी डिफ़ॉल्ट न भरें।
- **पहचान रखें।** अनुवाद के पार संदेश और correlation आइडेंटिफ़ायर ढोएँ ताकि आप एक विक्रेता के शिपमेंट अनुरोध को अपने ऑर्डर तक वापस ट्रेस कर सकें ([कोरिलेशन आइडेंटिफ़ायर](../कोरिलेशन-आइडेंटिफ़ायर/) देखें)।
- **स्पष्ट रूप से वर्ज़न करें।** संदेश में एक टाइप और वर्ज़न या एक [फ़ॉर्मेट इंडिकेटर](../फ़ॉर्मेट-इंडिकेटर/) शामिल करें ताकि translator जाने कि कौन सी मैपिंग लागू होती है, और migrations के दौरान पुरानी और नई मैपिंग साथ-साथ चलाएँ।
- **संख्यात्मक टाइप का ध्यान रखें।** floating-point धन और समय-क्षेत्र रूपांतरण क्लासिक अनुवाद बग हैं। धन को अंतिम क़दम तक integer लघु इकाइयों में रखें, और जानबूझकर तय करें कि एक टाइमस्टैम्प किस कैलेंडर तिथि से मैप होता है।
- **सरल मामलों के लिए घोषणात्मक मैपिंग को प्राथमिकता दें।** XSLT, JSONata, या एक मैपिंग तालिका ग़ैर-डेवलपरों के लिए समीक्षा करना आसान हो सकते हैं। जब मैपिंग में लॉजिक हो तो कोड पर लौटें।

## ज्ञात उपयोग

- Apache Camel processors, beans, और JSON, XML, CSV, और अधिक के लिए data formats के ज़रिए Message Translator लागू करता है।
- Spring Integration के transformers payloads को objects, JSON, XML, और maps के बीच बदलते हैं।
- XSLT XML दस्तावेज़ों को रूपांतरित करने के लिए डिज़ाइन किया गया था और दशकों से XML-आधारित एकीकरण का मुख्य औज़ार रहा है।
- एकीकरण प्लेटफ़ॉर्म और enterprise service buses (MuleSoft, Azure Logic Apps, Boomi) अपनी टूलिंग को दृश्य डेटा mappers पर केंद्रित करते हैं जो message translators हैं।
- electronic data interchange (EDI) gateways X12 या EDIFACT दस्तावेज़ों और आंतरिक फ़ॉर्मेट के बीच अनुवाद करते हैं।

## संबंधित पैटर्न

- [नॉर्मलाइज़र](../नॉर्मलाइज़र/): कई आने वाले फ़ॉर्मेट को सही translator पर route करता है ताकि वे सभी एक फ़ॉर्मेट में निकलें।
- [कैनोनिकल डेटा मॉडल](../कैनोनिकल-डेटा-मॉडल/): एक साझा फ़ॉर्मेट जो translators की संख्या को सिस्टम की संख्या में रैखिक रखता है।
- [कंटेंट एनरिचर](../कंटेंट-एनरिचर/): एक translator जो वह डेटा जोड़ता है जो सोर्स में शामिल नहीं था।
- [कंटेंट फ़िल्टर](../कंटेंट-फ़िल्टर/): एक translator जो डेटा हटाता या सपाट करता है।
- [एनवेलप रैपर](../एनवेलप-रैपर/): एक संदेश के चारों ओर परिवहन-स्तरीय headers और encryption लपेटता और खोलता है।
- [मैसेजिंग मैपर](../मैसेजिंग-मैपर/): गतिमान दो संदेश फ़ॉर्मेट के बीच के बजाय एक endpoint के अंदर डोमेन ऑब्जेक्ट और संदेशों के बीच मैप करता है।
- [अडैप्टर](../अडैप्टर/): object-oriented समकक्ष जो एक इंटरफ़ेस को दूसरे में बदलता है।
- [एंटी-करप्शन लेयर](../एंटी-करप्शन-लेयर/): domain-driven design सीमा जो एक विदेशी मॉडल को बाहर रखने के लिए अक्सर translators उपयोग करती है।

## संदर्भ और आगे पढ़ने के लिए

- Gregor Hohpe और Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003। अध्याय 3 Message Translator प्रस्तुत करता है; अध्याय 8, “Message Transformation”, इसके रूपांतर कवर करता है।
- Gregor Hohpe और Bobby Woolf, “Message Translator”, Enterprise Integration Patterns वेबसाइट। <https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessageTranslator.html>
- Spring Integration संदर्भ दस्तावेज़ीकरण, “Transformer”। <https://docs.spring.io/spring-integration/reference/transformer.html>
- Apache Camel दस्तावेज़ीकरण, “Enterprise Integration Patterns”। <https://camel.apache.org/components/latest/eips/enterprise-integration-patterns.html>
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003। अध्याय 14 Anti-Corruption Layer और translators के उसके उपयोग का वर्णन करता है।
- Martin Fowler, “TolerantReader”, martinfowler.com, 2011। <https://martinfowler.com/bliki/TolerantReader.html>
- JSON Schema। <https://json-schema.org/>
- Wikipedia, “Data transformation (computing)”। <https://en.wikipedia.org/wiki/Data_transformation_(computing)>
- Wikipedia, “Data mapping”। <https://en.wikipedia.org/wiki/Data_mapping>
