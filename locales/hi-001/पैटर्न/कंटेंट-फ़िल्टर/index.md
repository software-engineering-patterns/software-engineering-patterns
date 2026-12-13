---
title: कंटेंट फ़िल्टर
slug: कंटेंट-फ़िल्टर
category: enterprise-integration
kind: pattern
summary: हर संदेश से वे डेटा आइटम हटाएँ जिनकी एक प्राप्तकर्ता को ज़रूरत नहीं, और उसकी संरचना सरल करें, ताकि प्राप्तकर्ता को केवल वही मिले जो उसे देखना चाहिए।
aliases:
  - कंटेंट फ़िल्टर
  - सामग्री फ़िल्टर
  - Content Filter
  - Field filter
  - Message projection
tags:
  - messaging
  - transformation
  - integration
  - privacy
related:
  - कंटेंट-एनरिचर
  - मैसेज-फ़िल्टर
  - क्लेम-चेक
  - मैसेज-ट्रांसलेटर
  - सेलेक्टिव-कंज़्यूमर
  - कैनोनिकल-डेटा-मॉडल
  - एंटी-करप्शन-लेयर
  - नॉर्मलाइज़र
---
# कंटेंट फ़िल्टर

## सारांश

एक content filter एक संदेश लेता है और एक छोटा आगे भेजता है: यह उन फ़ील्ड को गिराता है जिनकी एक प्राप्तकर्ता को ज़रूरत नहीं, और अक्सर गहरी या दोहराने वाली संरचनाओं को एक सरल आकार में सपाट करता है। हर संदेश फिर भी पहुँचता है; हर एक बस कम ढोता है। यह एक content enricher का उलटा है, और इसे एक message filter से भ्रमित नहीं करना चाहिए, जो पूरे संदेश गिराता है।

## अन्य नाम

फ़ील्ड फ़िल्टर, संदेश प्रक्षेपण (message projection)। डेटाबेस शब्दों में ऑपरेशन एक [projection](https://en.wikipedia.org/wiki/Projection_(relational_algebra)) है: कुछ columns रखें, बाकी फेंक दें।

## उद्देश्य

एक बड़े या जटिल संदेश से निपटना सरल बनाएँ जब एक प्राप्तकर्ता की केवल कुछ डेटा आइटम में रुचि हो, और उस डेटा को कभी उस तक पहुँचने से रोकें जिसे प्राप्तकर्ता को नहीं देखना चाहिए।

## समस्या

एक सदस्यता बॉक्स कंपनी अपने ऑर्डर सिस्टम से एक `OrderCompleted` इवेंट प्रकाशित करती है। इवेंट आंतरिक उपभोक्ताओं के लिए बना है और यह दिखता है: ग्राहक नाम, ईमेल, फ़ोन, पूरे शिपिंग और बिलिंग पते, कार्ड के अंतिम चार अंक और समाप्ति माह, उपहार संदेश, bundles के अंदर bundles वाली पंक्तियों का एक नेस्टेड पेड़, आंतरिक मार्जिन आँकड़े, और धोखाधड़ी स्कोर।

दो नए उपभोक्ता आते हैं। एक मार्केटिंग एनालिटिक्स विक्रेता मापना चाहता है कि कौन से bundles किन क्षेत्रों में बिकते हैं। एक कार्बन लेखा भागीदार शिपिंग उत्सर्जन का अनुमान लगाने के लिए आइटम वज़न और गंतव्य क्षेत्र चाहता है। किसी को भी नाम, ईमेल, कार्ड डेटा, उपहार संदेश, या मार्जिन की ज़रूरत नहीं, और न ही किसी को उन्हें प्राप्त करना चाहिए। दोनों नेस्टेड bundle पेड़ से जूझते हैं।

उन्हें पूरा इवेंट भेजना तृतीय पक्षों को [personal data](https://en.wikipedia.org/wiki/Personal_data) और व्यावसायिक रहस्य लीक करेगा, हर गोपनीयता ऑडिट का दायरा बढ़ाएगा, और दो बाहरी टीमों को एक ऐसी संरचना parse करने को मजबूर करेगा जो आंतरिक टीम के फ़ील्ड जोड़ने के साथ बदलती रहेगी। ऑर्डर सिस्टम से प्रति उपभोक्ता एक अनुकूलित इवेंट प्रकाशित करवाना उसे हर भागीदार की ज़रूरतों से जोड़ता है। बीच में किसी चीज़ को हर संदेश को उतना काटना होगा जितना हर प्राप्तकर्ता को मिलना चाहिए।

## संदर्भ और प्रभावी कारक

- **निर्माता समृद्ध संदेश प्रकाशित करते हैं।** आंतरिक इवेंट और पैकेज्ड-application निर्यात सब कुछ ढोते हैं, क्योंकि कई उपभोक्ताओं को अलग उपसमूह चाहिए।
- **प्राप्तकर्ताओं को थोड़ा चाहिए।** अधिकांश उपभोक्ता मुट्ठी भर फ़ील्ड उपयोग करते हैं, और हर अतिरिक्त फ़ील्ड एक ऐसा फ़ील्ड है जिस पर वे निर्भर होने लग सकते हैं।
- **कुछ डेटा को एक सीमा पार नहीं करनी चाहिए।** गोपनीयता क़ानून, अनुबंध, और सुरक्षा नीति सीमित करती हैं कि हर प्राप्तकर्ता क्या रख सकता है। [Data minimization](https://en.wikipedia.org/wiki/Data_minimization) कुछ क्षेत्राधिकारों में एक क़ानूनी सिद्धांत है, केवल अच्छी रुचि नहीं।
- **संरचना आकार जितनी ही मायने रखती है।** पैकेज्ड applications अक्सर अपनी आंतरिक तालिकाओं के अनुरूप गहरे, दोहराने वाले पदानुक्रम निर्यात करते हैं, और प्राप्तकर्ता एक सपाट रिकॉर्ड चाहते हैं।
- **निर्माता schemas विकसित होते हैं।** अगर एक प्राप्तकर्ता हर फ़ील्ड देखता है, तो हर आंतरिक बदलाव एक बाहरी बदलाव बन जाता है।
- **हर फ़िल्टर बनाए रखने को एक और mapping है।** mappings सड़ती हैं जब कोई उनका मालिक नहीं।

## समाधान

कम दृश्य की ज़रूरत वाले हर प्राप्तकर्ता के पथ पर एक content filter रखें। फ़िल्टर हर संदेश पढ़ता है और एक नया बनाता है जिसमें केवल चुने फ़ील्ड हैं, संभवतः नाम बदले, मोटे किए, या सपाट। यह कुछ नया नहीं देखता और यह तय नहीं करता कि संदेश पहुँचाया जाना चाहिए या नहीं; यह केवल घटाता है।

प्रतिभागी हैं:

- **सोर्स संदेश**: पूरा, समृद्ध संदेश जैसा निर्माता प्रकाशित करता है।
- **Content filter**: एक transformer जो फ़ील्ड चुनता, सपाट करता, और कुछ मामलों में छिपाता है।
- **फ़िल्टर किया संदेश**: घटाया संदेश, अपने schema के साथ, जिसकी मालिक सीमा है न कि निर्माता।
- **प्राप्तकर्ता**: केवल फ़िल्टर किया संदेश देखता है।

तीन पड़ोसियों को इससे भ्रमित करना आसान है:

- एक [मैसेज फ़िल्टर](../मैसेज-फ़िल्टर/) एक शर्त के आधार पर एक चैनल से पूरे संदेश हटाता है। एक content filter हर संदेश के भाग हटाता है। एक उत्तर देता है “क्या यह संदेश जाना चाहिए?”, दूसरा “इस संदेश में क्या होना चाहिए?”।
- एक [सेलेक्टिव कंज़्यूमर](../सेलेक्टिव-कंज़्यूमर/) एक प्राप्तकर्ता को चुनने देता है कि एक चैनल से कौन से संदेश ले। message filter की तरह, यह पूरे संदेशों पर काम करता है।
- एक [कंटेंट एनरिचर](../कंटेंट-एनरिचर/) डेटा जोड़ता है; एक content filter उसे हटाता है। वे अक्सर एक जोड़ी के रूप में काम करते हैं, और [क्लेम चेक](../क्लेम-चेक/) ठीक वही जोड़ी है: एक बड़े आइटम को फ़िल्टर करके संग्रहीत करें, फिर जहाँ ज़रूरत हो उसे वापस समृद्ध करें।

एक content filter एक विशेष [मैसेज ट्रांसलेटर](../मैसेज-ट्रांसलेटर/) है। जब घटाया संदेश अवधारणाओं के नाम भी प्राप्तकर्ता की शब्दावली में बदलता है, तो यह एक [एंटी-करप्शन लेयर](../एंटी-करप्शन-लेयर/) के एक पक्ष के रूप में काम करने लगता है।

## संरचना

```mermaid
flowchart LR
    Orders[Order system] -->|"OrderCompleted: customer, payment, addresses, nested lines, margins"| Topic[(orders.completed)]
    Topic --> F1[Analytics filter]
    Topic --> F2[Emissions filter]
    F1 -->|"orderRef, region, bundles, totals"| Vendor[Analytics vendor]
    F2 -->|"orderRef, destination region, weights"| Partner[Carbon partner]
```

ऑर्डर सिस्टम एक समृद्ध इवेंट प्रकाशित करता है। हर बाहरी पथ का अपना फ़िल्टर है जो एक प्राप्तकर्ता के लिए एक छोटा, सपाट संदेश बनाता है। प्राप्तकर्ता कभी मूल इवेंट नहीं देखते, और हर फ़िल्टर यह समीक्षा करने की एकमात्र जगह है कि उस सीमा को क्या पार करता है।

## उदाहरण

पूरा इवेंट गहरा और संवेदनशील डेटा से भरा है। एनालिटिक्स विक्रेता के लिए फ़िल्टर किया संदेश सपाट, छोटा, और साझा करने के लिए सुरक्षित है।

```typescript
import { createHmac } from "node:crypto";

interface Address { line1: string; line2?: string; city: string; region: string; postalCode: string; country: string }

interface OrderLine {
  sku: string;
  name: string;
  quantity: number;
  unitPriceCents: number;
  unitCostCents: number;      // internal margin data
  weightGrams: number;
  children?: OrderLine[];     // bundles contain lines, which may contain bundles
}

interface OrderCompleted {
  orderId: string;
  completedAt: string;
  customer: { id: string; fullName: string; email: string; phone?: string };
  shippingAddress: Address;
  billingAddress: Address;
  payment: { method: "card" | "wallet"; last4?: string; expiryMonth?: string };
  giftMessage?: string;
  fraudScore: number;
  lines: OrderLine[];
  totals: { subtotalCents: number; discountCents: number; shippingCents: number; taxCents: number };
}

// What the analytics vendor receives: flat and free of direct identifiers.
interface AnalyticsOrder {
  schema: "analytics.order.v1";
  orderRef: string;            // keyed hash, stable per order, not reversible by the vendor
  customerRef: string;         // keyed hash, lets the vendor count repeat customers
  completedOn: string;         // date only
  country: string;
  region: string;
  postalPrefix: string;        // coarsened location
  items: { sku: string; quantity: number; bundleSku?: string }[];
  revenueCents: number;
}
```

फ़िल्टर एक स्पष्ट allowlist है। यहाँ नामित न किया कुछ भी कभी बाहर नहीं जाता, उन फ़ील्ड सहित जो ऑर्डर टीम अगले साल जोड़ेगी:

```typescript
export class AnalyticsContentFilter {
  constructor(private readonly pseudonymKey: Buffer) {}

  filter(order: OrderCompleted): AnalyticsOrder {
    const { country, region, postalCode } = order.shippingAddress;
    return {
      schema: "analytics.order.v1",
      orderRef: this.pseudonym("order", order.orderId),
      customerRef: this.pseudonym("customer", order.customer.id),
      completedOn: order.completedAt.slice(0, 10),
      country,
      region,
      postalPrefix: postalCode.replace(/\s+/g, "").slice(0, 3),
      items: flattenLines(order.lines),
      revenueCents: order.totals.subtotalCents - order.totals.discountCents,
    };
  }

  private pseudonym(kind: string, id: string): string {
    return createHmac("sha256", this.pseudonymKey).update(`${kind}:${id}`).digest("base64url").slice(0, 22);
  }
}

// Flatten the bundle tree into one list; keep only which top-level bundle an item came from.
function flattenLines(lines: OrderLine[], bundleSku?: string): AnalyticsOrder["items"] {
  return lines.flatMap((line) =>
    line.children?.length
      ? flattenLines(line.children, bundleSku ?? line.sku)
      : [{ sku: line.sku, quantity: line.quantity, ...(bundleSku ? { bundleSku } : {}) }],
  );
}
```

इसे बाहरी पथ पर जोड़ना, साथ में एक टेस्ट जो सीमा की रक्षा करता है। टेस्ट फ़िल्टर किए आउटपुट को serialize करता है और जाँचता है कि इनपुट का कोई संवेदनशील मान नहीं बचता:

```typescript
interface Bus {
  consume<T>(topic: string, handler: (message: T) => Promise<void>): void;
  publish(topic: string, message: unknown): Promise<void>;
}

declare const bus: Bus;
declare const pseudonymKey: Buffer;
declare const sampleOrder: OrderCompleted;

const analyticsFilter = new AnalyticsContentFilter(pseudonymKey);

bus.consume<OrderCompleted>("orders.completed", async (order) => {
  await bus.publish("partners.analytics.orders", analyticsFilter.filter(order));
});

// Boundary test: nothing sensitive leaks, whatever the order contains.
const out = JSON.stringify(analyticsFilter.filter(sampleOrder));
const forbidden = [
  sampleOrder.orderId,
  sampleOrder.customer.id,
  sampleOrder.customer.fullName,
  sampleOrder.customer.email,
  sampleOrder.shippingAddress.line1,
  sampleOrder.payment.last4,
  sampleOrder.giftMessage,
].filter((v): v is string => Boolean(v));
for (const value of forbidden) {
  if (out.includes(value)) throw new Error(`content filter leaked a sensitive value: ${value}`);
}
```

डिज़ाइन चुनाव पर ध्यान दें: फ़िल्टर एक कॉपी से ज्ञात-संवेदनशील फ़ील्ड हटाने के बजाय फ़ील्ड दर फ़ील्ड एक नया object बनाता है। एक denylist खुला विफल होता है; जिस दिन कोई `customer.dateOfBirth` जोड़ता है, वह लीक होता है। एक allowlist बंद विफल होता है।

## कब उपयोग करें

- एक प्राप्तकर्ता को एक बड़े संदेश का एक छोटा उपसमूह चाहिए, और आप उसे बाकी पर निर्भर होने से रोकना चाहते हैं।
- संदेश एक विश्वास, गोपनीयता, या संगठनात्मक सीमा पार करते हैं, और कुछ फ़ील्ड पार नहीं जाने चाहिए।
- एक पैकेज्ड application गहरी, दोहराने वाली संरचनाएँ निर्यात करता है और प्राप्तकर्ता एक सपाट रिकॉर्ड चाहता है।
- प्राप्तकर्ता पर bandwidth, भंडारण, या प्रति-संदेश मूल्य आकार को महत्वपूर्ण बनाते हैं।
- आप चाहते हैं कि निर्माता का आंतरिक schema बाहरी उपभोक्ताओं को तोड़े बिना विकसित हो।

## कब उपयोग न करें

- आप कुछ संदेशों को पूरी तरह रोकना चाहते हैं, उन्हें काटना नहीं। वह एक [मैसेज फ़िल्टर](../मैसेज-फ़िल्टर/) या एक [सेलेक्टिव कंज़्यूमर](../सेलेक्टिव-कंज़्यूमर/) है।
- प्राप्तकर्ता को ऐसा डेटा चाहिए जो संदेश में नहीं। फ़िल्टरिंग मदद नहीं कर सकती; आपको एक [कंटेंट एनरिचर](../कंटेंट-एनरिचर/) चाहिए।
- बड़ा भाग एक अकेला attachment या blob है जिसकी एक बाद के क़दम को ज़रूरत है। एक [क्लेम चेक](../क्लेम-चेक/) उपयोग करें ताकि डेटा फिर से प्राप्त किया जा सके।
- उपभोक्ता उसी टीम के स्वामित्व वाली एक आंतरिक सर्विस है और अधिकांश फ़ील्ड उपयोग करती है। एक फ़िल्टर थोड़े लाभ के लिए बनाए रखने को एक mapping जोड़ता है।
- संवेदनशील डेटा को कभी इवेंट में होना ही नहीं चाहिए था। निर्माता का अनुबंध ठीक करें; downstream एक फ़िल्टर डेटा को उस topic से नहीं हटाता जिस पर वह प्रकाशित हुआ था।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| प्राप्तकर्ताओं को छोटे, सरल संदेश मिलते हैं जिन्हें संसाधित करना आसान है | प्रति प्राप्तकर्ता बनाए रखने को एक और रूपांतरण और schema |
| संवेदनशील डेटा उन सिस्टम से बाहर रहता है जिन्हें उसे नहीं रखना चाहिए | फ़िल्टरिंग हानिपूर्ण है; यहाँ गिराया डेटा downstream पुनः प्राप्त नहीं किया जा सकता |
| निर्माता प्राप्तकर्ताओं को तोड़े बिना आंतरिक फ़ील्ड बदल सकता है | सोर्स schema बदलने पर अगर कोई मालिक नहीं तो फ़िल्टर भटकते हैं |
| सपाट करना पैकेज्ड-application संरचना छिपाता है | छद्मनामकरण और मोटा करने को वास्तव में गोपनीयता की रक्षा के लिए सावधान डिज़ाइन चाहिए |
| प्राप्तकर्ता पर bandwidth, भंडारण, और लागत घटाता है | पूरा संदेश upstream फिर भी मौजूद है और वहाँ संरक्षित होना चाहिए |

केंद्रीय तनाव न्यूनतावाद और भविष्य की ज़रूरतों के बीच है। एक कसा फ़िल्टर प्राप्तकर्ताओं को अलग और संवेदनशील डेटा को सीमित रखता है, लेकिन आपका गिराया हर फ़ील्ड एक ऐसा फ़ील्ड है जो एक प्राप्तकर्ता बाद में चाह सकता है, और उसे माँगने का मतलब सीमा पर एक बदलाव है। वह घर्षण आमतौर पर एक विशेषता है: यह सीमा पार करने वाली चीज़ों के हर विस्तार को एक जानबूझकर, समीक्षित निर्णय बनाता है। प्राप्तकर्ता की ज़रूरत पूरी करने वाले सबसे छोटे संदेश से शुरू करें, और अनुरोध पर फ़ील्ड जोड़ें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **Allowlist करें, denylist नहीं।** आउटपुट को नामित फ़ील्ड से बनाएँ। तब सोर्स में नए फ़ील्ड डिफ़ॉल्ट रूप से अंदर रहते हैं।
- **फ़िल्टर किए संदेश को अपना schema और version दें।** यह प्राप्तकर्ता के साथ एक अनुबंध है, निर्माता के schema से अलग।
- **एक keyed hash से छद्मनाम दें।** एक ईमेल या ID का सादा hash अनुमान से उलटा जा सकता है। एक गुप्त key (HMAC) उपयोग करें और उसे अपनी अवधारण नीति के अनुसार घुमाएँ। याद रखें कि छद्मनामित डेटा अक्सर क़ानून में फिर भी व्यक्तिगत डेटा है।
- **उपयोगी हो तो गिराने के बजाय मोटा करें।** timestamps के बजाय तिथियाँ, पूरे कोड के बजाय डाक prefixes, जन्म तिथियों के बजाय आयु वर्ग।
- **जितना संभव हो सोर्स के क़रीब फ़िल्टर करें।** जो डेटा कभी एक साझा topic तक नहीं पहुँचता वह उससे लीक नहीं हो सकता। जब निर्माता आपका हो, तो बाद में फ़िल्टर करने से एक अलग, न्यूनतम इवेंट प्रकाशित करना बेहतर हो सकता है।
- **सीमा टेस्ट करें।** ऊपर जैसा एक लीक टेस्ट, यथार्थवादी fixtures के साथ चलाया, सस्ता बीमा है।
- **सरल मामलों के लिए declarative tools उपयोग करें।** कई प्लेटफ़ॉर्म कॉन्फ़िगरेशन से फ़ील्ड गिरा या नाम बदल सकते हैं; कोड को सपाट करने और छिपाने के लिए रखें।

## ज्ञात उपयोग

- अपाचे कैमल का Content Filter EIP, आमतौर पर XPath, JSONPath, या एक घटाया संदेश बनाने वाले processor से लागू।
- काफ़्का कनेक्ट के ReplaceField जैसे single message transforms, जो Kafka और बाहरी सिस्टम के बीच रिकॉर्ड बहते समय फ़ील्ड शामिल, बाहर, या नाम बदलते हैं।
- अमेज़न EventBridge input transformers, जो JSON paths से एक इवेंट के फ़ील्ड चुनते हैं और एक target के लिए एक छोटा इनपुट बनाते हैं।
- ग्राफ़क्यूएल, जहाँ हर client query एक समृद्ध schema से ठीक वे फ़ील्ड चुनती है जो वह चाहती है।
- लॉगिंग pipelines जो रिकॉर्ड को एक तृतीय-पक्ष लॉग सर्विस को भेजने से पहले संवेदनशील फ़ील्ड छिपाती या गिराती हैं।

## संबंधित पैटर्न

- [कंटेंट एनरिचर](../कंटेंट-एनरिचर/): उलटा ऑपरेशन, वह डेटा जोड़ना जो प्राप्तकर्ता को चाहिए।
- [मैसेज फ़िल्टर](../मैसेज-फ़िल्टर/): शर्त से पूरे संदेश गिराता है; एक content filter हर संदेश काटता है।
- [क्लेम चेक](../क्लेम-चेक/): एक बड़े आइटम को फ़िल्टर करता है, उसे संग्रहीत करता है, और बाद में उसे वापस समृद्ध करता है।
- [मैसेज ट्रांसलेटर](../मैसेज-ट्रांसलेटर/): सामान्य रूपांतरण पैटर्न; एक content filter एक घटाने वाला translator है।
- [सेलेक्टिव कंज़्यूमर](../सेलेक्टिव-कंज़्यूमर/): एक उपभोक्ता को चुनने देता है कि वह कौन से संदेश प्राप्त करे, न कि कौन से फ़ील्ड।
- [कैनोनिकल डेटा मॉडल](../कैनोनिकल-डेटा-मॉडल/): एक साझा मॉडल जिससे फ़िल्टर अक्सर प्रक्षेपित करते हैं।
- [एंटी-करप्शन लेयर](../एंटी-करप्शन-लेयर/): एक सीमा जो दूसरे मॉडल को आपके में अनुवादित और घटाती है।
- [नॉर्मलाइज़र](../नॉर्मलाइज़र/): कई फ़ॉर्मेट को एक में बदलता है; फ़िल्टर अक्सर उसके बाद आते हैं।

## संदर्भ और आगे पढ़ने के लिए

- Gregor Hohpe और Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003। Content Filter की मूल कैटलॉग प्रविष्टि। <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe और Bobby Woolf, “Content Filter”, enterpriseintegrationpatterns.com। <https://www.enterpriseintegrationpatterns.com/patterns/messaging/ContentFilter.html>
- Apache Camel दस्तावेज़ीकरण, “Content Filter”। <https://camel.apache.org/components/latest/eips/content-filter-eip.html>
- Amazon Web Services, “Amazon EventBridge input transformation”, Amazon EventBridge User Guide। <https://docs.aws.amazon.com/eventbridge/latest/userguide/eb-transform-target-input.html>
- GraphQL Foundation, “Queries”, GraphQL दस्तावेज़ीकरण। <https://graphql.org/learn/queries/>
- Microsoft, “Claim-Check pattern”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/patterns/claim-check>
- Wikipedia, “Data minimization”। <https://en.wikipedia.org/wiki/Data_minimization>
- Wikipedia, “Enterprise Integration Patterns”। <https://en.wikipedia.org/wiki/Enterprise_Integration_Patterns>
