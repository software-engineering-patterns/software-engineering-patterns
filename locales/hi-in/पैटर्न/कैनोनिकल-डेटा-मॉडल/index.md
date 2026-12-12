---
title: कैनोनिकल डेटा मॉडल
slug: कैनोनिकल-डेटा-मॉडल
category: enterprise-integration
kind: pattern
summary: सिस्टम के बीच आदान-प्रदान किए संदेशों के लिए एक application-स्वतंत्र डेटा फ़ॉर्मेट परिभाषित करें, ताकि हर सिस्टम हर दूसरे सिस्टम के फ़ॉर्मेट के बजाय केवल उस फ़ॉर्मेट से और उसमें अनुवाद करे।
aliases:
  - कैनोनिकल डेटा मॉडल
  - मानक डेटा मॉडल
  - Canonical Data Model
  - Canonical Model
  - Common Data Model
  - Enterprise Data Model
tags:
  - messaging
  - message-transformation
  - data-modeling
  - integration
related:
  - नॉर्मलाइज़र
  - मैसेज-ट्रांसलेटर
  - बाउंडेड-कॉन्टेक्स्ट
  - पब्लिश्ड-लैंग्वेज
  - एंटी-करप्शन-लेयर
  - टॉलरेंट-रीडर
  - कंज़्यूमर-ड्रिवन-कॉन्ट्रैक्ट
  - मैसेज-बस
---
# कैनोनिकल डेटा मॉडल

## सारांश

एक Canonical Data Model उस डेटा के लिए एक साझा, application-स्वतंत्र फ़ॉर्मेट है जिसका सिस्टम आदान-प्रदान करते हैं। हर application अपने आंतरिक मॉडल और canonical वाले के बीच अनुवाद करता है, और कभी सीधे दूसरे application के फ़ॉर्मेट में नहीं। N applications के साथ आपको N × (N − 1) तक के बजाय लगभग 2N translators चाहिए, और एक application जोड़ने का मतलब एक फ़ॉर्मेट के लिए translators लिखना है, बाकी सबके लिए नहीं।

## अन्य नाम

मानक मॉडल (canonical model), साझा डेटा मॉडल, एंटरप्राइज़ डेटा मॉडल (जब यह पूरे संगठन तक दायरे में हो), साझा सूचना मॉडल।

## उद्देश्य

अलग डेटा फ़ॉर्मेट उपयोग करने वाले एकीकृत applications के बीच निर्भरताएँ न्यूनतम करें, एक मध्यवर्ती फ़ॉर्मेट लाकर जिस पर वे सभी सहमत हैं और जिसका उनमें से कोई मालिक नहीं।

## समस्या

एक मध्यम आकार का खुदरा विक्रेता एक ऑनलाइन दुकान, अपनी दुकानों में एक point-of-sale सिस्टम, एक गोदाम प्रबंधन सिस्टम, वित्त के लिए एक [enterprise resource planning](https://en.wikipedia.org/wiki/Enterprise_resource_planning) (ERP) सिस्टम, और एक ग्राहक संबंध प्रबंधन (CRM) tool चलाता है। हर एक की ऑर्डर की अपनी धारणा है। दुकान क़ीमतों को एक मुद्रा फ़ील्ड के साथ decimal strings के रूप में संग्रहीत करती है। point-of-sale सिस्टम integer cents उपयोग करता है और यूरो मानता है। ERP की अपने ग्राहक नंबरों के साथ एक header-और-पंक्तियाँ संरचना है। गोदाम SKUs और मात्राओं की परवाह करता है और क़ीमतों के बारे में कुछ नहीं।

पहले एकीकरण point to point बने थे। दुकान ERP को ERP के फ़ॉर्मेट में और गोदाम को गोदाम के फ़ॉर्मेट में ऑर्डर भेजती है। point-of-sale सिस्टम अपने translators की जोड़ी के साथ वही करता है। फिर CRM दोनों चैनलों से ऑर्डर चाहता है, इसलिए दो और translators दिखते हैं। ऑर्डर का आदान-प्रदान करने वाले पाँच सिस्टम को 20 तक निर्देशित अनुवाद चाहिए हो सकते हैं, और एक सिस्टम में हर फ़ॉर्मेट बदलाव उसे छूने वाले हर translator में लहर की तरह फैलता है। जब ERP बदला जाता है, तो टीम ERP-फ़ॉर्मेट संदेश बनाने वाले कोड के ग्यारह टुकड़े खोजती है, चार टीमों के स्वामित्व में।

अनुवाद लॉजिक कठिन नहीं। समस्या उसका आकार है: जोड़ीवार निर्भरताओं का एक जाल जहाँ हर सिस्टम का आंतरिक मॉडल बाकी सबके एकीकरण कोड में लीक होता है।

## संदर्भ और प्रभावी कारक

- **applications अपने मॉडल रखते हैं।** पैकेज्ड सॉफ़्टवेयर, legacy सिस्टम, और अधिग्रहीत प्रोडक्ट एक साझा आंतरिक मॉडल नहीं अपनाएँगे, और उन्हें अपनाना भी नहीं चाहिए।
- **जोड़ीवार अनुवाद ख़राब scale करता है।** संभावित translators की संख्या applications की संख्या के वर्ग के साथ बढ़ती है।
- **एक सिस्टम बदलना स्थानीय होना चाहिए।** आप ERP को उसे छूने वाले हर एकीकरण को फिर से लिखे बिना बदलना चाहते हैं।
- **एक साझा फ़ॉर्मेट एक साझा अनुबंध है।** सब उस पर निर्भर हैं, इसलिए उसे बदलना महँगा है और उसे शासन चाहिए।
- **सहमति कठिन है।** अलग विभाग सच में “ग्राहक” या “ऑर्डर” से अलग चीज़ों का मतलब लेते हैं। उन सभी को संतुष्ट करने की कोशिश करने वाला मॉडल विशाल और अस्पष्ट हो सकता है।
- **अतिरिक्त hops की कुछ लागत है।** एक के बजाय दो अनुवाद प्रसंस्करण समय और बग्स के लिए एक और जगह जोड़ते हैं।

## समाधान

सिस्टम सीमाओं को पार करने वाले हर प्रकार के बिज़नेस संदेश के लिए किसी भी भाग लेने वाले application से स्वतंत्र एक डेटा फ़ॉर्मेट डिज़ाइन करें: `Order`, `Customer`, `Shipment`, इत्यादि। इसे स्पष्ट अर्थ के साथ एक schema के रूप में प्रकाशित करें: इकाइयाँ, मुद्राएँ, time zones, identifier योजनाएँ, आवश्यक और वैकल्पिक फ़ील्ड। संदेश भेजने वाला हर application अपने आंतरिक मॉडल से canonical फ़ॉर्मेट में अनुवाद करता है; एक प्राप्त करने वाला हर application canonical फ़ॉर्मेट से अपने आंतरिक मॉडल में अनुवाद करता है। messaging infrastructure, routers, और साझा सर्विस केवल canonical संदेश देखते हैं।

प्रतिभागी हैं:

- **Canonical schema**: सहमत संदेश फ़ॉर्मेट, versioned और दस्तावेज़ित, अक्सर JSON Schema, Apache Avro, Protocol Buffers, या XML Schema में व्यक्त।
- **Application translators**: प्रति application और संदेश टाइप एक आने वाला और एक जाने वाला [मैसेज ट्रांसलेटर](../मैसेज-ट्रांसलेटर/), आमतौर पर application के [चैनल अडैप्टर](../चैनल-अडैप्टर/) में या उसके बगल में रहते हुए।
- **Normalizers**: जहाँ कई legacy फ़ॉर्मेट एक ही canonical संदेश को डेटा देते हैं, एक [नॉर्मलाइज़र](../नॉर्मलाइज़र/) उन सभी को बदलता है।
- **शासन**: schema के लिए एक मालिक और एक बदलाव प्रक्रिया, क्योंकि हर प्रतिभागी उस पर निर्भर है।

canonical मॉडल एक डेटा आदान-प्रदान फ़ॉर्मेट है, एक डेटाबेस schema नहीं और किसी सर्विस का आंतरिक domain मॉडल नहीं। वह अंतर तीखा रखें। applications को कभी आंतरिक रूप से canonical टाइप उपयोग करने को मजबूर नहीं करना चाहिए; मुद्दा यह है कि उनके आंतरिक टाइप उनके रहें।

इस पैटर्न को उसके पड़ोसियों से अलग करना भी मदद करता है। एक Normalizer एक तंत्र है जो एक संदेश के कई फ़ॉर्मेट को एक अकेले फ़ॉर्मेट में बदलता है; Canonical Data Model स्वयं सहमत फ़ॉर्मेट है। domain-driven design से एक [पब्लिश्ड लैंग्वेज](../पब्लिश्ड-लैंग्वेज/) bounded contexts के बीच उपयोग की एक सुदस्तावेज़ित साझा भाषा है, और एक canonical मॉडल उसे देने का एक तरीक़ा है। एक [शेयर्ड कर्नेल](../शेयर्ड-कर्नेल/) दो टीमों के बीच वास्तविक मॉडल कोड साझा करता है; एक canonical मॉडल केवल wire फ़ॉर्मेट साझा करता है।

## संरचना

```mermaid
flowchart LR
    SHOP[Online shop] -- shop to canonical --> BUS((Canonical Order messages))
    POS[Point of sale] -- POS to canonical --> BUS
    BUS -- canonical to ERP --> ERP[ERP]
    BUS -- canonical to WMS --> WMS[Warehouse]
    BUS -- canonical to CRM --> CRM[CRM]
```

हर किनारा उस ओर के application के स्वामित्व वाला एक translator है। केंद्र केवल canonical संदेश ढोता है। ERP बदलने का मतलब एक नया canonical-से-ERP translator लिखना है; दुकान, point-of-sale सिस्टम, गोदाम, और CRM अछूते हैं। एक नए ऑर्डर सोर्स के रूप में एक मोबाइल ऐप जोड़ने का मतलब एक ऐप-से-canonical translator है, और हर मौजूदा उपभोक्ता को उसके ऑर्डर मुफ़्त में मिलते हैं।

## उदाहरण

यह TypeScript उदाहरण एक canonical `Order` संदेश का वर्ज़न 2 परिभाषित करता है, स्पष्ट इकाइयों और identifier योजनाओं के साथ, और सीमा पर एक runtime validator। फिर यह ऑनलाइन दुकान का जाने वाला translator और ERP का आने वाला translator दिखाता है। दोनों applications कभी एक-दूसरे के टाइप संदर्भित नहीं करते।

```typescript
// canonical/order.v2.ts: published by the integration team, consumed by everyone.
export interface CanonicalMoney {
  amountMinor: number;   // integer minor units, for example cents
  currency: string;      // ISO 4217 code, for example "EUR"
}

export interface CanonicalOrderLine {
  sku: string;           // global SKU from the product information system
  quantity: number;
  unitPrice: CanonicalMoney;
}

export interface CanonicalOrderV2 {
  schema: "com.example.order/v2";
  orderId: string;       // globally unique, assigned by the sales channel
  channel: "web" | "store" | "mobile";
  customerId: string;    // golden customer ID from the master data service
  placedAt: string;      // ISO 8601 in UTC
  lines: CanonicalOrderLine[];
  total: CanonicalMoney;
}

export function assertCanonicalOrder(value: unknown): asserts value is CanonicalOrderV2 {
  const o = value as Partial<CanonicalOrderV2>;
  const problems: string[] = [];
  if (o.schema !== "com.example.order/v2") problems.push("schema");
  if (typeof o.orderId !== "string" || o.orderId.length === 0) problems.push("orderId");
  if (typeof o.customerId !== "string") problems.push("customerId");
  if (typeof o.placedAt !== "string" || !o.placedAt.endsWith("Z")) problems.push("placedAt must be UTC");
  if (!Array.isArray(o.lines) || o.lines.length === 0) problems.push("lines");
  for (const line of o.lines ?? []) {
    if (!Number.isInteger(line.quantity) || line.quantity <= 0) problems.push(`quantity for ${line.sku}`);
    if (!Number.isInteger(line.unitPrice.amountMinor)) problems.push(`unitPrice for ${line.sku}`);
  }
  if (problems.length > 0) throw new Error(`Invalid canonical order: ${problems.join(", ")}`);
}
```

दुकान का आंतरिक मॉडल decimal strings और अपने ग्राहक नंबर उपयोग करता है। उसका जाने वाला translator उस रूपांतरण का मालिक है:

```typescript
// shop/integration/to-canonical.ts
import type { CanonicalOrderV2 } from "../../canonical/order.v2";
import { assertCanonicalOrder } from "../../canonical/order.v2";

interface ShopOrder {
  id: string;
  webCustomerId: number;
  createdAt: Date;
  currency: "EUR" | "USD";
  items: { productCode: string; qty: number; price: string }[];
}

const toMinor = (decimal: string): number => Math.round(Number.parseFloat(decimal) * 100);

export function shopOrderToCanonical(
  order: ShopOrder,
  resolveCustomer: (webCustomerId: number) => string,
): CanonicalOrderV2 {
  const lines = order.items.map((item) => ({
    sku: item.productCode,
    quantity: item.qty,
    unitPrice: { amountMinor: toMinor(item.price), currency: order.currency },
  }));
  const canonical: CanonicalOrderV2 = {
    schema: "com.example.order/v2",
    orderId: `web-${order.id}`,
    channel: "web",
    customerId: resolveCustomer(order.webCustomerId),
    placedAt: order.createdAt.toISOString(),
    lines,
    total: {
      amountMinor: lines.reduce((sum, l) => sum + l.unitPrice.amountMinor * l.quantity, 0),
      currency: order.currency,
    },
  };
  assertCanonicalOrder(canonical); // fail at the sender, not at five receivers
  return canonical;
}
```

ERP का आने वाला translator केवल canonical फ़ॉर्मेट और ERP का अपना दस्तावेज़ लेआउट जानता है:

```typescript
// erp/integration/from-canonical.ts
import type { CanonicalOrderV2 } from "../../canonical/order.v2";
import { assertCanonicalOrder } from "../../canonical/order.v2";

interface ErpSalesDocument {
  docType: "SO";
  externalRef: string;
  debtor: string;
  postingDate: string; // YYYY-MM-DD
  currency: string;
  positions: { posNo: number; material: string; qty: number; netValue: number }[];
}

export function canonicalToErp(message: unknown, debtorFor: (customerId: string) => string): ErpSalesDocument {
  assertCanonicalOrder(message);
  return {
    docType: "SO",
    externalRef: message.orderId,
    debtor: debtorFor(message.customerId),
    postingDate: message.placedAt.slice(0, 10),
    currency: message.total.currency,
    positions: message.lines.map((line, index) => ({
      posNo: (index + 1) * 10,
      material: line.sku,
      qty: line.quantity,
      netValue: (line.unitPrice.amountMinor * line.quantity) / 100,
    })),
  };
}
```

दो विवरण अधिकांश मूल्य ढोते हैं। canonical schema अपनी इकाइयाँ और identifier योजनाएँ स्पष्ट रूप से बताता है (minor units, [ISO 4217](https://en.wikipedia.org/wiki/ISO_4217) मुद्रा कोड, UTC timestamps, एक master-data ग्राहक ID), जो उन मूक असहमतियों को हटाता है जो जोड़ीवार एकीकरण जमा करते हैं। और दोनों पक्ष सीमा पर सत्यापित करते हैं, इसलिए एक विकृत संदेश वहीं पकड़ा जाता है जहाँ वह बना। `schema` फ़ील्ड एक version marker का काम करता है, इसलिए एक v3 को v2 के साथ लाया जा सकता है।

## कब उपयोग करें

- कई applications एक ही प्रकार के बिज़नेस डेटा का आदान-प्रदान करते हैं, और point-to-point अनुवादों की संख्या बढ़ रही है।
- आप समय के साथ applications बदलने या जोड़ने की अपेक्षा करते हैं, और चाहते हैं कि हर बदलाव स्थानीय रहे।
- आप साझा एकीकरण सर्विस (routing, ऑडिटिंग, एनालिटिक्स) चलाते हैं जिन्हें कई के बजाय एक फ़ॉर्मेट समझना चाहिए।
- अलग सिस्टम इकाइयों, identifiers, या time zones पर असहमत हैं, और आपको सीमा पर एक आधिकारिक परिभाषा चाहिए।
- आप बाहरी भागीदारों को डेटा प्रकाशित करते हैं और अपने आंतरिक सिस्टम से अलग एक स्थिर अनुबंध चाहते हैं।

## कब उपयोग न करें

- केवल दो या तीन सिस्टम डेटा का आदान-प्रदान करते हैं। सीधे translators सरल हैं और canonical परत बिना लाभ के hops जोड़ती है।
- आप canonical मॉडल को हर सर्विस का आंतरिक मॉडल बनाने के लिए प्रलोभित हैं। वह एक wire फ़ॉर्मेट को एक वितरित monolith में बदलता है; आंतरिक मॉडल अलग रखें।
- भाग लेने वाले domains सच में एक ही शब्द से अलग चीज़ों का मतलब लेते हैं, और एक परिभाषा थोपना मायने रखने वाले अंतरों को मिटा देगा। इसके बजाय स्पष्ट अनुवाद के साथ अलग [बाउंडेड कॉन्टेक्स्ट](../बाउंडेड-कॉन्टेक्स्ट/) मॉडल करें।
- आप इसके लिए शासन में कर्मचारी नहीं लगा सकते। बिना मालिक का canonical मॉडल वैकल्पिक फ़ील्ड के कूड़ाघर में सड़ जाता है।
- टीमों को अपने अनुबंध स्वतंत्र रूप से और जल्दी विकसित करने हैं। [कंज़्यूमर-ड्रिवन कॉन्ट्रैक्ट](../कंज़्यूमर-ड्रिवन-कॉन्ट्रैक्ट/) से जाँचे संकीर्ण, उपभोक्ता-विशिष्ट अनुबंध आपकी बेहतर सेवा कर सकते हैं।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| translators applications की संख्या के साथ रैखिक रूप से बढ़ते हैं, द्विघात रूप से नहीं | हर संदेश दो बार अनुवादित होता है, latency और कोड जोड़ते हुए |
| एक application बदलना या जोड़ना एक स्थानीय बदलाव है | मॉडल एक साझा निर्भरता बन जाता है जिसे बदलना धीमा है |
| इकाइयों, identifiers, और अर्थ की एक आधिकारिक परिभाषा | संगठन-व्यापी मॉडल अस्पष्ट, अधिकतर वैकल्पिक संरचनाओं में फूलते हैं |
| साझा infrastructure एक फ़ॉर्मेट संभालता है | शासन, versioning, और एक मालिक चाहिए |
| बाहरी भागीदार अनुबंधों के लिए स्वाभाविक नींव | domains के बीच वास्तविक अर्थ अंतरों को छिपा सकता है |

केंद्रीय तनाव दायरा है। मुट्ठी भर सिस्टम द्वारा साझा एक सुसमझे संदेश टाइप के लिए एक canonical मॉडल सस्ता है और जल्दी लागत वसूल करता है। एक संगठन-व्यापी canonical मॉडल जो हर विभाग के लिए हर अवधारणा का वर्णन करने की कोशिश करता है, कंपनी में सबसे धीमी चलने वाली कलाकृति बन जाता है, हर बदलाव के लिए उन टीमों की स्वीकृति चाहिए जिन्हें उसकी परवाह नहीं। “एंटरप्राइज़ डेटा मॉडल” की domain-driven design आलोचना यहाँ लागू होती है: अर्थ संदर्भ से भिन्न होता है। व्यावहारिक उत्तर canonical मॉडल को छोटा, एक domain या एक [मैसेज बस](../मैसेज-बस/) तक दायरे में, versioned, और वास्तव में सीमाएँ पार करने वाली चीज़ों तक सीमित रखना है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **एक आदर्श मॉडल से नहीं, वास्तविक संदेशों से शुरू करें।** canonical फ़ॉर्मेट को उससे परिभाषित करें जो सिस्टम आज वास्तव में आदान-प्रदान करते हैं, फिर उसे बढ़ाएँ। “एक ग्राहक के बारे में सब कुछ” का ऊपर से नीचे मॉडल शायद ही एकीकरण काम से मिलने पर बचता है।
- **केवल संरचना नहीं, अर्थ बताएँ।** `amount` नाम का फ़ील्ड अपनी इकाई, मुद्रा, और rounding नियम के बिना बेकार है। उन्हें schema में दस्तावेज़ित करें।
- **जानबूझकर वर्ज़न करें।** संगत versions में वैकल्पिक फ़ील्ड जोड़ें; तोड़ने वाले बदलावों के लिए एक नया major version लाएँ और उपभोक्ताओं के migrate होने तक दोनों चलाएँ। एक schema registry संगतता नियम लागू करने में मदद करती है।
- **पाठकों को सहिष्णु बनाएँ।** उपभोक्ताओं को अज्ञात फ़ील्ड अनदेखे करने चाहिए, एक [टॉलरेंट रीडर](../टॉलरेंट-रीडर/) की शैली में, ताकि जोड़ने वाले बदलाव उन्हें न तोड़ें।
- **translators application के साथ स्वामित्व में रखें।** application का मॉडल जानने वाली टीम को उसके translators की मालिक होना चाहिए, अक्सर एक [एंटी-करप्शन लेयर](../एंटी-करप्शन-लेयर/) के अंदर। हर translator लिखने वाली एक केंद्रीय टीम एक बाधा बन जाती है।
- **master डेटा संदर्भ स्पष्ट रखें।** तय करें कि canonical मॉडल किस सिस्टम के identifiers उपयोग करता है, और स्थानीय IDs अनुवाद करने के लिए lookup सर्विस दें।
- **साझा fixtures से टेस्ट करें।** schema के साथ उदाहरण canonical संदेश प्रकाशित करें, और हर application के टेस्ट suite में हर translator को उनके विरुद्ध चलाएँ।

## ज्ञात उपयोग

- उद्योग मानक संगठनों के पार canonical मॉडल के रूप में काम करते हैं: स्वास्थ्य सेवा में HL7 FHIR, वित्तीय messaging में ISO 20022, और ख़रीद और invoicing दस्तावेज़ों के लिए OASIS Universal Business Language (UBL)।
- डिस्ट्रिब्यूटेड मैनेजमेंट टास्क फ़ोर्स का Common Information Model (CIM) IT infrastructure का वर्णन करने के लिए एक canonical मॉडल देता है।
- क्लाउडइवेंट्स, एक Cloud Native Computing Foundation विनिर्देश, इवेंट metadata के लिए एक canonical envelope मानकीकृत करता है, payload को हर domain पर छोड़ते हुए।
- [Enterprise service bus](https://en.wikipedia.org/wiki/Enterprise_service_bus) deployments आमतौर पर canonical संदेश फ़ॉर्मेट को bus पर एकमात्र अनुमत फ़ॉर्मेट के रूप में परिभाषित करते हैं, adapters हर endpoint पर अनुवाद करते हुए।

## संबंधित पैटर्न

- [नॉर्मलाइज़र](../नॉर्मलाइज़र/): एक संदेश के कई आने वाले फ़ॉर्मेट को canonical फ़ॉर्मेट में बदलता है।
- [मैसेज ट्रांसलेटर](../मैसेज-ट्रांसलेटर/): एक canonical मॉडल में हर किनारे का building block।
- [बाउंडेड कॉन्टेक्स्ट](../बाउंडेड-कॉन्टेक्स्ट/): समझाता है कि सब कुछ के लिए एक मॉडल क्यों विफल होता है; एक canonical मॉडल को संदर्भ सीमाओं का सम्मान करना चाहिए।
- [पब्लिश्ड लैंग्वेज](../पब्लिश्ड-लैंग्वेज/): एक दस्तावेज़ित साझा आदान-प्रदान भाषा के लिए domain-driven design शब्द; एक canonical मॉडल एक आम कार्यान्वयन है।
- [एंटी-करप्शन लेयर](../एंटी-करप्शन-लेयर/): एक application के आंतरिक मॉडल को canonical वाले से बचाता है, और उलटा भी।
- [टॉलरेंट रीडर](../टॉलरेंट-रीडर/): उपभोक्ताओं को canonical schema में जोड़ने वाले बदलावों से बचने देता है।
- [कंज़्यूमर-ड्रिवन कॉन्ट्रैक्ट](../कंज़्यूमर-ड्रिवन-कॉन्ट्रैक्ट/): एक विकल्प या पूरक जो अनुबंधों को संकीर्ण और टेस्ट किया रखता है।
- [मैसेज बस](../मैसेज-बस/): एक साझा messaging infrastructure जो आमतौर पर एक canonical फ़ॉर्मेट अनिवार्य करता है।

## संदर्भ और आगे पढ़ने के लिए

- Gregor Hohpe और Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003। अध्याय 8, “Message Transformation”, Canonical Data Model का परिचय देता है।
- Gregor Hohpe और Bobby Woolf, “Canonical Data Model”, Enterprise Integration Patterns वेबसाइट। <https://www.enterpriseintegrationpatterns.com/patterns/messaging/CanonicalDataModel.html>
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003। अध्याय 14, “Maintaining Model Integrity”, bounded contexts, Published Language, और Anti-Corruption Layer कवर करता है।
- Martin Fowler, “BoundedContext”, martinfowler.com, 2014। <https://martinfowler.com/bliki/BoundedContext.html>
- Martin Fowler, “TolerantReader”, martinfowler.com, 2011। <https://martinfowler.com/bliki/TolerantReader.html>
- Sam Newman, *Building Microservices*, दूसरा संस्करण, O'Reilly, 2021।
- Confluent, “Schema Registry”, Confluent दस्तावेज़ीकरण। <https://docs.confluent.io/platform/current/schema-registry/index.html>
- CloudEvents विनिर्देश। <https://cloudevents.io/>
- Wikipedia, “Canonical model”। <https://en.wikipedia.org/wiki/Canonical_model>
