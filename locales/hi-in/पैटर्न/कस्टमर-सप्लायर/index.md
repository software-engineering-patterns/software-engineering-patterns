---
title: कस्टमर-सप्लायर
slug: कस्टमर-सप्लायर
category: domain-driven-design
kind: pattern
summary: एक upstream टीम (आपूर्तिकर्ता) और एक downstream टीम (ग्राहक) सहमत होती हैं कि downstream की ज़रूरतें upstream के कार्य में नियोजित की जाती हैं, ग्राहक द्वारा लिखे और आपूर्तिकर्ता द्वारा चलाए स्वचालित स्वीकृति tests के साथ।
aliases:
  - ग्राहक-आपूर्तिकर्ता
  - कस्टमर-सप्लायर
  - ग्राहक/आपूर्तिकर्ता विकास टीमें
  - Customer-Supplier
  - Customer/Supplier Development Teams
  - Customer/Supplier
tags:
  - domain-driven-design
  - context-mapping
  - strategic-design
  - team-collaboration
related:
  - कॉन्टेक्स्ट-मैप
  - बाउंडेड-कॉन्टेक्स्ट
  - कन्फ़ॉर्मिस्ट
  - पार्टनरशिप
  - ओपन-होस्ट-सर्विस
  - एंटी-करप्शन-लेयर
  - कंज़्यूमर-ड्रिवन-कॉन्ट्रैक्ट
  - पब्लिश्ड-लैंग्वेज
---
# कस्टमर-सप्लायर

## सारांश

Customer-Supplier दो bounded contexts के बीच एक संबंध का वर्णन करता है जिसमें एक दूसरे पर निर्भर है, और upstream टीम downstream टीम की ज़रूरतों की सेवा के लिए प्रतिबद्ध है। downstream टीम एक ग्राहक के रूप में कार्य करती है: यह आवश्यकताएँ बताती है, योजना में भाग लेती है, और स्वचालित स्वीकृति tests लिखती है जिन्हें upstream टीम अपने build के हिस्से के रूप में चलाती है। परिणाम एक [upstream](https://en.wikipedia.org/wiki/Upstream_(software_development)) टीम है जो स्वतंत्र रूप से बदल सकती है जब तक वह अपने ग्राहक के tests हरे रखे।

## अन्य नाम

ग्राहक/आपूर्तिकर्ता विकास टीमें (Customer/Supplier Development Teams), वह नाम जो Eric Evans *Domain-Driven Design* में उपयोग करते हैं। context maps आमतौर पर दोनों छोरों को upstream और downstream के लिए “U” और “D” से चिह्नित करते हैं।

## उद्देश्य

दो टीमों के बीच एक एक-दिशात्मक निर्भरता को स्पष्ट और स्वस्थ बनाएँ: downstream टीम को upstream टीम की प्राथमिकताओं में एक वास्तविक आवाज़ दें, और upstream टीम को एक सुरक्षा जाल दें जो उसे बताए कि कब एक बदलाव उसके ग्राहक को तोड़ेगा।

## समस्या

एक ऑनलाइन खुदरा विक्रेता अपने platform को एक ordering संदर्भ और एक shipping संदर्भ में विभाजित करता है, हर एक की अपनी टीम के साथ। shipping एक API से ऑर्डर डेटा पढ़ता है जिसकी स्वामी ordering टीम है। ordering टीम अपने काम की योजना बनाती है, साप्ताहिक ship करती है, और API को अपने संदर्भ का एक कार्यान्वयन विवरण मानती है। एक sprint में, वे `deliveryAddress` का नाम `shippingAddress` करते हैं और फ़ोन नंबरों को वैकल्पिक बनाते हैं, ordering के लिए दोनों उचित बदलाव। shipping को सोमवार सुबह पता चलता है, जब label printer उन courier deliveries के लिए labels बनाना बंद कर देता है जिन्हें एक फ़ोन नंबर चाहिए।

shipping टीम एक “address validated” flag माँगती है जो उन्हें एक नए carrier के लिए चाहिए। यह ordering टीम के backlog में बीस items के पीछे आता है जिनकी ordering product owner अधिक परवाह करता है, और एक तिमाही वहीं रहता है। shipping इसके बजाय एक रात्रि डेटाबेस export से flag निकालना शुरू करता है।

कोई भी टीम बुरी नीयत से काम नहीं कर रही। समस्या यह है कि निर्भरता वास्तविक और एक-दिशात्मक है, लेकिन योजना, प्रक्रिया, या tooling में कुछ भी इसे परिलक्षित नहीं करता। downstream टीम की कोई आवाज़ नहीं, और upstream टीम को कोई चेतावनी नहीं।

## संदर्भ और प्रभावी कारक

- **निर्भरता एक तरफ़ चलती है।** shipping को ordering चाहिए; ordering को shipping नहीं चाहिए। downstream की सफलता upstream में लिए निर्णयों पर निर्भर करती है।
- **upstream टीम के अपने लक्ष्य हैं।** यह अपने product owner और उपयोगकर्ताओं को उत्तर देती है, और downstream कई हितधारकों में से एक है।
- **दोनों टीमें एक साझा प्रबंधन श्रृंखला को रिपोर्ट करती हैं**, या कम से कम एक तक escalate कर सकती हैं। यह बातचीत को संभव बनाता है, और यह मायने रखता है: इसके बिना, संबंध [कन्फ़ॉर्मिस्ट](../कन्फ़ॉर्मिस्ट/) तक गिर जाता है।
- **upstream बदलाव अनिवार्य हैं।** upstream मॉडल को विकसित होना चाहिए, और उसके interface को जमाना उसे रोक देगा।
- **मैनुअल समन्वय स्केल नहीं होता।** meetings और wiki पृष्ठ शुक्रवार शाम 4 बजे एक नाम बदले field को नहीं पकड़ते।
- **downstream टीमें अपनी ज़रूरतें सबसे अच्छी तरह जानती हैं।** केवल ग्राहक सटीक रूप से बता सकता है कि वह किस पर निर्भर है।

## समाधान

संबंध को औपचारिक रूप से स्थापित करें, एक सामाजिक और एक तकनीकी हिस्से दोनों के साथ।

सामाजिक पक्ष पर:

- **भूमिकाओं का नाम रखें।** [कॉन्टेक्स्ट मैप](../कॉन्टेक्स्ट-मैप/) पर दर्ज करें कि कौन सा संदर्भ upstream (आपूर्तिकर्ता) है और कौन सा downstream (ग्राहक)।
- **साथ योजना बनाएँ।** downstream टीम upstream टीम की योजना में भाग लेती है, जैसे एक ग्राहक लेगा। इसके अनुरोधों को दूसरे काम के साथ प्राथमिकता दी जाती है, और upstream टीम उन तिथियों के लिए प्रतिबद्ध होती है जिन्हें वह रख सके।
- **एक साझा प्राधिकारी के ज़रिए escalate करें।** जब प्राथमिकताएँ टकराती हैं, तो दोनों टीमों के लिए ज़िम्मेदार एक manager या product lead निर्णय लेता है, downstream को गिड़गिड़ाने के लिए छोड़ने के बजाय।

तकनीकी पक्ष पर:

- **ग्राहक-स्वामित्व वाले स्वीकृति tests।** downstream टीम स्वचालित tests लिखती है जो ठीक वर्णित करते हैं कि वह upstream interface में किस पर निर्भर है: fields, अर्थ, status codes, event आकार। Evans इन्हें संयुक्त रूप से विकसित और upstream टीम के build के हिस्से के रूप में चलाने की माँग करते हैं। आज यह आमतौर पर [कंज़्यूमर-ड्रिवन कॉन्ट्रैक्ट](../कंज़्यूमर-ड्रिवन-कॉन्ट्रैक्ट/) के साथ किया जाता है।
- **आपूर्तिकर्ता उन्हें हर बदलाव पर चलाता है।** एक विफल ग्राहक test upstream merge को उसी तरह रोकता है जैसे upstream टीम के अपने tests करते हैं।
- **downstream अनुवाद downstream रहता है।** ग्राहक आपूर्तिकर्ता के मॉडल को अपने में अनुवाद करता है, अक्सर एक पतली [एंटी-करप्शन लेयर](../एंटी-करप्शन-लेयर/) या अनुवादक में, ताकि उसका मॉडल हर upstream विवरण के आगे न झुके।

प्रतिभागी हैं **upstream (आपूर्तिकर्ता) टीम और संदर्भ**, **downstream (ग्राहक) टीम और संदर्भ**, उनके बीच **interface** (एक API, events, या एक library), ग्राहक के स्वामित्व वाला **स्वीकृति test suite**, और **साझा योजना और escalation पथ**।

यह अपने पड़ोसियों से कैसे भिन्न है: एक [पार्टनरशिप](../पार्टनरशिप/) में, दो टीमें एक-दूसरे पर निर्भर हैं और साथ सफल या विफल होती हैं; Customer-Supplier में, निर्भरता एक-तरफ़ा है और आपूर्तिकर्ता ग्राहक के बिना सफल हो सकता है। [कन्फ़ॉर्मिस्ट](../कन्फ़ॉर्मिस्ट/) में, downstream एक ऐसे upstream पर निर्भर है जो उसे समायोजित नहीं करेगा, इसलिए वह upstream मॉडल को जैसा है वैसा अपनाता है। एक [ओपन होस्ट सर्विस](../ओपन-होस्ट-सर्विस/) वह है जो एक आपूर्तिकर्ता बनाता है जब उसके कई ग्राहक हैं और वह अपने interface को हर एक के लिए अनुकूलित नहीं कर सकता।

## संरचना

```mermaid
flowchart LR
    subgraph Upstream["Ordering context (supplier, U)"]
        API[Orders API]
        CI[Supplier build pipeline]
    end
    subgraph Downstream["Shipping context (customer, D)"]
        Tests[Customer acceptance tests]
        Translator[Order translator]
        Model[Shipping model]
    end
    API -->|order data| Translator --> Model
    Tests -->|published to| CI
    CI -->|verifies| API
    Downstream -.->|requirements in planning| Upstream
```

डेटा orders API और एक downstream अनुवादक के ज़रिए upstream से downstream बहता है। tests दूसरी तरफ़ बहते हैं: ग्राहक अपने स्वीकृति tests प्रकाशित करता है, और आपूर्तिकर्ता की pipeline उन्हें हर बदलाव पर वास्तविक API के विरुद्ध चलाती है। आवश्यकताएँ संयुक्त योजना के ज़रिए upstream बहती हैं।

## उदाहरण

shipping टीम अपनी अपेक्षाओं को डेटा और छोटी जाँचों के रूप में, एक package में लिखती है जिसकी वह स्वामी है और जिसे प्रकाशित करती है। हर मामला एक provider state का नाम देता है जिसे ordering टीम set up करना जानती है।

```typescript
// shipping-contracts/src/orders-api.contract.ts
// Owned by the Shipping team. Run by the Ordering team in CI.

export type ProviderState = "order ORD-1001 is paid and has a courier address" | "order ORD-404 does not exist";

export interface ContractCase {
  name: string;
  given: ProviderState;
  path: string;
  expectStatus: number;
  check?: (body: unknown) => string[]; // returns a list of problems, empty if fine
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null;

function requireStrings(obj: unknown, path: string, fields: string[]): string[] {
  if (!isRecord(obj)) return [`${path} must be an object`];
  return fields.filter((f) => typeof obj[f] !== "string" || obj[f] === "").map((f) => `${path}.${f} must be a non-empty string`);
}

export const ordersApiContract: ContractCase[] = [
  {
    name: "paid order exposes what we need to print a courier label",
    given: "order ORD-1001 is paid and has a courier address",
    path: "/orders/ORD-1001",
    expectStatus: 200,
    check: (body) => {
      if (!isRecord(body)) return ["body must be an object"];
      const problems = [
        ...requireStrings(body, "order", ["id", "status"]),
        ...requireStrings(body.shippingAddress, "order.shippingAddress", ["line1", "city", "postalCode", "country", "phone"]),
      ];
      if (body.status !== "paid") problems.push("order.status must be 'paid'");
      if (!Array.isArray(body.lines) || body.lines.length === 0) problems.push("order.lines must be a non-empty array");
      return problems;
    },
  },
  { name: "unknown order returns 404", given: "order ORD-404 does not exist", path: "/orders/ORD-404", expectStatus: 404 },
];
```

ध्यान दें कि अनुबंध क्या नहीं जाँचता। यह हर उस field को अनदेखा करता है जिसे shipping उपयोग नहीं करता, इसलिए ordering टीम बिना पूछे कुछ और जोड़, नाम बदल, या हटा सकती है। यही बिंदु है: tests ग्राहक की वास्तविक निर्भरता को encode करते हैं, आपूर्तिकर्ता के पूरे मॉडल को नहीं।

ordering टीम अपनी pipeline में ग्राहक के मामलों को अपने वास्तविक API के विरुद्ध चलाती है। यहाँ एक विफलता merge को रोकती है।

```typescript
// ordering-service/test/customer-contracts.test.ts
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { ordersApiContract, type ProviderState } from "@shop/shipping-contracts";
import { startOrdersApi, type RunningApi } from "../src/server.js";
import { seed } from "./fixtures.js";

const states: Record<ProviderState, () => Promise<void>> = {
  "order ORD-1001 is paid and has a courier address": () => seed.paidOrder("ORD-1001", { phone: "+1 503 555 0100" }),
  "order ORD-404 does not exist": async () => {},
};

let api: RunningApi;
before(async () => { api = await startOrdersApi({ port: 0, database: "memory" }); });
after(async () => { await api.stop(); });

for (const contractCase of ordersApiContract) {
  test(`customer Shipping: ${contractCase.name}`, async () => {
    await api.reset();
    await states[contractCase.given]();
    const response = await fetch(new URL(contractCase.path, api.baseUrl));
    assert.equal(response.status, contractCase.expectStatus);
    if (contractCase.check) assert.deepEqual(contractCase.check(await response.json()), []);
  });
}
```

downstream पक्ष पर, एक छोटा अनुवादक आपूर्तिकर्ता के प्रतिनिधित्व को shipping के अपने मॉडल में बदलता है, ताकि shipping मॉडल ordering के नामकरण पर निर्भर न हो।

```typescript
// shipping-service/src/ordering-translator.ts
export interface ShipmentRequest {
  reference: string;
  recipient: { street: string; city: string; postcode: string; countryCode: string; phone: string };
  itemCount: number;
}

interface OrdersApiOrder {
  id: string;
  shippingAddress: { line1: string; city: string; postalCode: string; country: string; phone: string };
  lines: { quantity: number }[];
}

export async function fetchShipmentRequest(baseUrl: string, orderId: string): Promise<ShipmentRequest> {
  const response = await fetch(new URL(`/orders/${encodeURIComponent(orderId)}`, baseUrl));
  if (!response.ok) throw new Error(`Ordering returned ${response.status} for ${orderId}`);
  const order = (await response.json()) as OrdersApiOrder;
  const a = order.shippingAddress;
  return {
    reference: order.id,
    recipient: { street: a.line1, city: a.city, postcode: a.postalCode, countryCode: a.country, phone: a.phone },
    itemCount: order.lines.reduce((n, l) => n + l.quantity, 0),
  };
}
```

इसके साथ, समस्या कथन का नाम बदला address field ordering टीम के build को shipping टीम और field का नाम लेने वाले संदेश के साथ विफल कर देता। ordering टीम तब पुराना नाम रख सकती थी, नए को उसके साथ जोड़ सकती थी, या merge करने से पहले shipping से बात कर सकती थी।

## कब उपयोग करें

- एक संदर्भ स्पष्ट रूप से दूसरे पर निर्भर है, और upstream downstream पर निर्भर नहीं है।
- दोनों टीमें एक साझा प्रबंधन संरचना के तहत बैठती हैं जो प्राथमिकताओं की मध्यस्थता कर सकती है, इसलिए upstream के पास downstream की सेवा का एक वास्तविक प्रोत्साहन है।
- upstream interface इतनी बार बदलता है कि अघोषित टूटना एक वास्तविक जोखिम है।
- downstream की विशिष्ट ज़रूरतें (नए fields, नए events) हैं जिन्हें एक पूर्वानुमेय समय-सारणी पर upstream की योजनाओं में आना चाहिए।
- upstream के केवल कुछ downstream टीमें हैं, इसलिए प्रति-ग्राहक tests और योजना भागीदारी वहन योग्य हैं।

## कब उपयोग न करें

- जब upstream एक बाहरी vendor है या एक टीम जिसके पास आपकी मदद का कोई प्रोत्साहन नहीं। [कन्फ़ॉर्मिस्ट](../कन्फ़ॉर्मिस्ट/) की योजना बनाएँ या एक [एंटी-करप्शन लेयर](../एंटी-करप्शन-लेयर/) से अपनी रक्षा करें।
- जब दोनों टीमें एक-दूसरे पर निर्भर हों। वह एक [पार्टनरशिप](../पार्टनरशिप/) है, दोनों दिशाओं में संयुक्त योजना और एकीकरण के साथ।
- जब upstream कई उपभोक्ताओं की सेवा करता है। हर एक के लिए अनुकूलन असंभव हो जाता है; एक [पब्लिश्ड लैंग्वेज](../पब्लिश्ड-लैंग्वेज/) के साथ एक [ओपन होस्ट सर्विस](../ओपन-होस्ट-सर्विस/) प्रकाशित करें और consumer contracts केवल यह जानने के लिए उपयोग करें कि क्या उपयोग में है।
- जब दोनों संदर्भ एक छोटा, समान मॉडल साझा करते हैं जिसकी दोनों टीमें स्वामी हैं। वह एक [शेयर्ड कर्नेल](../शेयर्ड-कर्नेल/) है।
- जब downstream की ज़रूरतें तुच्छ और स्थिर हैं, तो अच्छे release notes वाला एक versioned interface वह सब हो सकता है जो आपको चाहिए।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| downstream को upstream प्राथमिकताओं में एक वास्तविक आवाज़ मिलती है | upstream टीम अतिरिक्त योजना और test रखरखाव उठाती है |
| तोड़ने वाले बदलाव release से पहले, आपूर्तिकर्ता के build में पकड़े जाते हैं | ग्राहक tests अति-निर्दिष्ट कर सकते हैं और आपूर्तिकर्ता को धीमा कर सकते हैं |
| आपूर्तिकर्ता परखे अनुबंध के भीतर स्वतंत्र रूप से refactor कर सकता है | संगठनात्मक सद्भावना और एक साझा escalation पथ पर निर्भर करता है |
| context map पर निर्भरता और उसकी दिशा को स्पष्ट बनाता है | प्रति आपूर्तिकर्ता कई ग्राहकों तक स्केल नहीं होता |
| साझा tests दस्तावेज़ करते हैं कि एकीकरण वास्तव में किस पर निर्भर है | provider states और test fixtures को टीमों में बनाए रखना होगा |

केंद्रीय तनाव आपूर्तिकर्ता की विकसित होने की स्वतंत्रता और ग्राहक की स्थिरता की ज़रूरत के बीच है। पैटर्न के बिना, आपूर्तिकर्ता को पूर्ण स्वतंत्रता है और ग्राहक हर टूटना झेलता है। हर चीज़ पर assert करने वाले बुरी तरह लिखे ग्राहक tests के साथ, ग्राहक को स्थिरता मिलती है और आपूर्तिकर्ता जम जाता है। समाधान सटीकता है: ग्राहक tests को केवल उस पर assert करना चाहिए जो ग्राहक वास्तव में उपयोग करता है, और योजना को पुरानी के बजाय नई ज़रूरतें कवर करनी चाहिए। ऐसे करने पर, दोनों पक्षों को अधिकांश वह मिलता है जो वे चाहते हैं, और शेष संघर्ष उनके ऊपर के साझा प्राधिकारी के पास जाते हैं, जहाँ वे होने चाहिए।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **tests अनुबंध हैं।** Evans का मूल सूत्रीकरण स्वचालित स्वीकृति tests पर केंद्रित है जिन्हें ग्राहक लिखने में मदद करता है और आपूर्तिकर्ता चलाता है। [कंज़्यूमर-ड्रिवन कॉन्ट्रैक्ट](../कंज़्यूमर-ड्रिवन-कॉन्ट्रैक्ट/) सर्विस interfaces के स्तर पर वही विचार है; Pact जैसे उपकरण pipelines के बीच contracts और सत्यापन परिणामों के आदान-प्रदान को स्वचालित करते हैं।
- **Provider states।** हर मामले को एक नामित पूर्व-शर्त दें जिसे आपूर्तिकर्ता set up करना जानता है। यह ग्राहक के tests को पठनीय रखता है और आपूर्तिकर्ता को अपने fixtures स्वतंत्र रूप से बदलने देता है।
- **उपयोग पर assert करें, आकार पर नहीं।** केवल वे fields जाँचें जो downstream पढ़ता है। downstream पक्ष पर एक [टॉलरेंट रीडर](../टॉलरेंट-रीडर/) संकीर्ण contracts के साथ अच्छी तरह जुड़ता है।
- **Version और deprecate करें।** जब आपूर्तिकर्ता को एक अनुबंध तोड़ना ही है, तो [API वर्ज़निंग](../api-वर्ज़निंग/) या एक expand-and-contract migration उपयोग करें और ग्राहक के साथ एक समय-सीमा पर सहमत हों।
- **Conformist में भटकने पर नज़र रखें।** अगर ग्राहक के अनुरोधों का सम्मान होना बंद हो जाए, तो संबंध बदल गया है। context map अपडेट करें, और upstream मॉडल के आपके में रिसने से पहले एक anti-corruption layer जोड़ने पर विचार करें।
- **टीम topology।** पैटर्न एक platform या दूसरी stream-aligned टीम का उपभोग करने वाली एक stream-aligned टीम पर अच्छी तरह map होता है। *Team Topologies* के शब्दों में, संबंध अक्सर सहयोग के रूप में शुरू होता है और “X-as-a-Service” में स्थिर होता है।

## संबंधित पैटर्न

- [कॉन्टेक्स्ट मैप](../कॉन्टेक्स्ट-मैप/): जहाँ upstream और downstream भूमिकाएँ दर्ज की जाती हैं।
- [बाउंडेड कॉन्टेक्स्ट](../बाउंडेड-कॉन्टेक्स्ट/): वे इकाइयाँ जिनके संबंध का यह पैटर्न वर्णन करता है।
- [कन्फ़ॉर्मिस्ट](../कन्फ़ॉर्मिस्ट/): downstream किस पर लौटता है जब upstream उसे समायोजित नहीं करेगा।
- [पार्टनरशिप](../पार्टनरशिप/): दो टीमों के बीच परस्पर निर्भरता, एक-तरफ़ा निर्भरता के विपरीत।
- [ओपन होस्ट सर्विस](../ओपन-होस्ट-सर्विस/): आपूर्तिकर्ता का विकल्प जब उसके कई ग्राहक हों।
- [एंटी-करप्शन लेयर](../एंटी-करप्शन-लेयर/): downstream अनुवाद जो आपूर्तिकर्ता के मॉडल को ग्राहक के मॉडल से बाहर रखता है।
- [कंज़्यूमर-ड्रिवन कॉन्ट्रैक्ट](../कंज़्यूमर-ड्रिवन-कॉन्ट्रैक्ट/): ग्राहक-स्वामित्व वाले स्वीकृति tests के लिए आधुनिक तंत्र।
- [पब्लिश्ड लैंग्वेज](../पब्लिश्ड-लैंग्वेज/): एक सुप्रलेखित विनिमय प्रारूप जिसे एक आपूर्तिकर्ता अपने सभी ग्राहकों को दे सकता है।
- [शेयर्ड कर्नेल](../शेयर्ड-कर्नेल/): एक छोटे साझा मॉडल का संयुक्त स्वामित्व, एक विकल्प जब निर्भरता परस्पर और अवधारणाएँ समान हों।

## संदर्भ और आगे पढ़ने के लिए

- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003, अध्याय 14, “Maintaining Model Integrity”, खंड “Customer/Supplier Development Teams”। <https://www.informit.com/store/domain-driven-design-tackling-complexity-in-the-heart-9780321125217>
- Eric Evans, *Domain-Driven Design Reference: Definitions and Pattern Summaries*, Dog Ear Publishing, 2015। <https://www.domainlanguage.com/ddd/reference/>
- Vaughn Vernon, *Implementing Domain-Driven Design*, Addison-Wesley, 2013, अध्याय 3, “Context Maps”। <https://www.informit.com/store/implementing-domain-driven-design-9780321834577>
- Vlad Khononov, *Learning Domain-Driven Design*, O'Reilly, 2021। Conformist, Anti-Corruption Layer, और Open Host Service के साथ Customer-Supplier पर चर्चा करती है।
- Ian Robinson, “Consumer-Driven Contracts: A Service Evolution Pattern”, martinfowler.com, 2006। <https://martinfowler.com/articles/consumerDrivenContracts.html>
- Matthew Skelton और Manuel Pais, *Team Topologies: Organizing Business and Technology Teams for Fast Flow*, IT Revolution, 2019। <https://teamtopologies.com/book>
- DDD Crew, “Context Mapping”, GitHub। <https://github.com/ddd-crew/context-mapping>
- Pact दस्तावेज़ीकरण। <https://docs.pact.io/>
