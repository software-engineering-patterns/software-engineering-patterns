---
title: डेटा मेश
slug: डेटा-मेश
category: data
kind: pattern
summary: विश्लेषणात्मक डेटा उन व्यावसायिक domains को दें जो उसे उत्पन्न करते हैं, उसे एक साझा self-serve platform पर स्वामित्व वाले डेटा उत्पादों के रूप में प्रकाशित करें, और स्वचालित, संघीय शासन के ज़रिए सामान्य नियम लागू करें।
aliases:
  - डेटा मेश
  - डेटा जाल
  - डोमेन-उन्मुख डेटा आर्किटेक्चर
  - Data Mesh
  - Domain-oriented data architecture
tags:
  - data-architecture
  - domain-driven-design
  - governance
  - sociotechnical
related:
  - डेटा-लेक
  - डेटा-लेकहाउस
  - बाउंडेड-कॉन्टेक्स्ट
  - प्लेटफ़ॉर्म-टीम
  - स्ट्रीम-अलाइन्ड-टीम
  - कॉनवे-का-नियम
  - कंज़्यूमर-ड्रिवन-कॉन्ट्रैक्ट
  - पब्लिश्ड-लैंग्वेज
---
# डेटा मेश

## सारांश

Data Mesh विश्लेषणात्मक डेटा के लिए एक सामाजिक-तकनीकी दृष्टिकोण है जिसमें हर व्यावसायिक domain अपने डेटा को उत्पादों के रूप में स्वयं रखता, बनाता, और परोसता है, कच्चा डेटा एक केंद्रीय डेटा टीम को सौंपने के बजाय। एक साझा self-serve platform एक डेटा उत्पाद प्रकाशित करना सस्ता बनाता है, और एक संघीय शासन समूह कुछ वैश्विक नियम तय करता है जिन्हें platform स्वचालित रूप से लागू करता है। यह उतना ही एक संगठनात्मक बदलाव है जितना एक तकनीकी।

## अन्य नाम

डोमेन-उन्मुख डेटा आर्किटेक्चर (domain-oriented data architecture)। Zhamak Dehghani ने Thoughtworks में रहते हुए 2019 में यह शब्द पेश किया।

## उद्देश्य

विश्लेषणात्मक डेटा को संगठन के साथ स्केल करें, डेटा की ज़िम्मेदारी वहाँ रखकर जहाँ उस डेटा का ज्ञान रहता है, जबकि domains में डेटा को खोजने योग्य, भरोसेमंद, और अंतरसंचालनीय रखें।

## समस्या

बारह इंजीनियरों की एक केंद्रीय डेटा टीम वाले एक खुदरा विक्रेता की कल्पना करें। वे [data lake](https://en.wikipedia.org/wiki/Data_lake) और warehouse के स्वामी हैं, और हर दूसरी टीम उन पर निर्भर है। checkout टीम बदलती है कि छूट कैसे दर्ज होती है; तीन सप्ताह बाद marketing dashboard एक राजस्व उछाल दिखाता है जो वास्तविक नहीं, क्योंकि केंद्रीय pipeline अभी भी पुराने format की व्याख्या करती है। डेटा टीम को इसके बारे में एक नाराज़ कार्यकारी से पता चलता है। वे checkout domain को अच्छी तरह नहीं जानते, इसलिए वे checkout टीम से पूछते हैं, जो कहती है कि बदलाव release notes में था।

इस बीच नए datasets के लिए अनुरोध कतार दो महीने लंबी है। fulfillment टीम customer-service टीम के लिए डिलीवरी-समय डेटा प्रकाशित करना चाहती है, लेकिन उसे केंद्रीय टीम से गुज़रना होगा, जिसे सीखना होगा कि fulfillment की दुनिया में “delivered” का क्या अर्थ है (carrier को सौंपा? दरवाज़े पर scan किया?)। हर नया स्रोत अधिक pipelines जोड़ता है जिन्हें केवल केंद्रीय टीम समझती है, और टीम पर्याप्त तेज़ी से भर्ती नहीं कर सकती।

bottleneck संरचनात्मक है। जो लोग डेटा समझते हैं (domain टीमें) विश्लेषणात्मक रूप से उसके स्वामी नहीं हैं, और जो लोग उसके स्वामी हैं (केंद्रीय टीम) उसे नहीं समझते। केंद्रीय टीम में इंजीनियर जोड़ना, या एक बड़ा lake ख़रीदना, यह नहीं बदलता।

## संदर्भ और प्रभावी कारक

- **domain ज्ञान वितरित है।** “ऑर्डर”, “shipment”, या “सक्रिय ग्राहक” का अर्थ उन टीमों में रहता है जो वे सिस्टम बनाती हैं।
- **केंद्रीकरण एक bottleneck बनाता है।** हर producer और हर उपभोक्ता के बीच एक टीम एक कतार बन जाती है।
- **उपभोक्ताओं को संगति चाहिए।** domains में डेटा जोड़ने वाले विश्लेषकों को साझा पहचानकर्ता, formats, और गुणवत्ता गारंटियाँ चाहिए।
- **स्वायत्तता विचलन पैदा करती है।** साझा मानकों के बिना, विकेंद्रीकृत डेटा असंगत tables का एक दलदल बनता है।
- **domain टीमों के पास सीमित डेटा कौशल और समय है।** हर टीम से अपना डेटा infrastructure शुरू से चलाने को कहना अवास्तविक है।
- **अनुपालन वैश्विक है।** गोपनीयता, retention, और access नियम हर जगह लागू होते हैं, डेटा का स्वामी जो भी हो।

## समाधान

Data Mesh Dehghani द्वारा वर्णित चार सिद्धांतों पर टिका है।

1. **Domain स्वामित्व।** विश्लेषणात्मक डेटा उस domain का है जो उसे उत्पन्न करता है या सबसे अच्छी तरह समझता है, [बाउंडेड कॉन्टेक्स्ट](../बाउंडेड-कॉन्टेक्स्ट/) सीमाओं से संरेखित। checkout टीम checkout के विश्लेषणात्मक डेटा की उसी तरह स्वामी है जैसे वह checkout सर्विस की है।
2. **उत्पाद के रूप में डेटा।** हर प्रकाशित dataset एक *डेटा उत्पाद* है जिसका एक स्वामी, उपभोक्ता, दस्तावेज़ीकरण, एक schema, गुणवत्ता और ताज़गी उद्देश्य, और एक versioning नीति है। यह खोजने योग्य, संबोधित करने योग्य, भरोसेमंद, स्व-वर्णनात्मक, अंतरसंचालनीय, और सुरक्षित होना चाहिए।
3. **Self-serve डेटा platform।** एक [प्लेटफ़ॉर्म टीम](../प्लेटफ़ॉर्म-टीम/) भंडारण, pipelines, catalog, access नियंत्रण, और निगरानी को पक्की सड़कों के रूप में देती है, ताकि एक डेटा उत्पाद प्रकाशित करने में दिन लगें, एक समर्पित डेटा इंजीनियर नहीं।
4. **संघीय गणनात्मक शासन।** domains और platform के प्रतिनिधि कुछ वैश्विक मानकों (पहचानकर्ता, व्यक्तिगत डेटा का वर्गीकरण, अंतरसंचालनीयता formats) पर सहमत होते हैं, और platform उन्हें समीक्षा बैठकों के बजाय कोड में लागू करता है।

प्रतिभागी हैं:

- **डेटा उत्पाद**: आर्किटेक्चर की इकाई। यह कोड (pipelines), डेटा, metadata, और infrastructure को bundle करता है, और tables, files, या streams जैसे *output ports* उजागर करता है।
- **Domain टीम**: एक [स्ट्रीम-अलाइन्ड टीम](../स्ट्रीम-अलाइन्ड-टीम/) जो अपनी परिचालन सेवाओं के साथ एक या अधिक डेटा उत्पादों की स्वामी है।
- **Platform**: self-serve परत जो डेटा उत्पादों का प्रावधान करती है, उन्हें एक catalog में पंजीकृत करती है, और नीति जाँचें चलाती है।
- **शासन समूह**: एक संघीय निकाय जो वैश्विक नीतियाँ परिभाषित करता है; यह डेटा का स्वामी नहीं।
- **उपभोक्ता**: विश्लेषक, data scientists, और दूसरे डेटा उत्पाद जो output ports पढ़ते हैं।

एक data mesh कोई तकनीक नहीं जिसे आप install करें। आप इसे एक warehouse, एक [डेटा लेकहाउस](../डेटा-लेकहाउस/), या एक मिश्रण पर लागू कर सकते हैं; परिभाषित बदलाव यह है कि किसका स्वामी कौन है और मानक कैसे लागू होते हैं।

## संरचना

```mermaid
flowchart TB
    subgraph Checkout domain
        CS[Checkout service] --> CDP[Data product: orders]
    end
    subgraph Fulfillment domain
        FS[Fulfillment service] --> FDP[Data product: shipments]
    end
    subgraph Customer domain
        CDP --> CX[Data product: customer lifetime value]
        FDP --> CX
    end
    PL[Self-serve platform: storage, catalog, policy engine] -.provisions and checks.-> CDP
    PL -.-> FDP
    PL -.-> CX
    GOV[Federated governance] -->|policies as code| PL
    CX --> AN[Analysts and dashboards]
```

हर domain अपने सिस्टमों से डेटा उत्पाद प्रकाशित करता है। downstream domains स्रोत-संरेखित उत्पादों को उपभोक्ता-संरेखित उत्पादों में संयोजित करते हैं, जैसे customer lifetime value। platform हर उत्पाद का प्रावधान करता है और हर deployment को उन नीतियों के विरुद्ध जाँचता है जिन्हें शासन समूह लिखता है। कोई भी एक केंद्रीय pipeline टीम से होकर नहीं जाता।

## उदाहरण

गणनात्मक शासन का मतलब है कि नीतियाँ हर डेटा उत्पाद के descriptor के विरुद्ध कोड के रूप में चलती हैं। नीचे का TypeScript एक डेटा उत्पाद अनुबंध, वैश्विक नीतियों का एक समूह, और platform जाँच को मॉडल करता है जो एक नीति विफल होने पर प्रकाशन अवरुद्ध करती है।

```typescript
type Classification = "public" | "internal" | "personal" | "sensitive-personal";

interface Column {
  name: string;
  type: "string" | "int64" | "decimal" | "timestamp" | "boolean";
  classification: Classification;
  description: string;
}

interface OutputPort {
  name: string;
  kind: "table" | "stream" | "file";
  schemaVersion: string; // semantic version
  columns: Column[];
}

interface DataProduct {
  id: string;               // globally addressable, for example "checkout.orders"
  domain: string;
  owner: { team: string; email: string };
  description: string;
  outputPorts: OutputPort[];
  freshnessSloMinutes: number;
  retentionDays: number;
  inputs: string[];         // ids of upstream data products
}

interface PolicyResult { policy: string; passed: boolean; message?: string }
type Policy = (product: DataProduct) => PolicyResult;

// Global policies agreed by the federated governance group.
const policies: Policy[] = [
  (p) => ({
    policy: "has-owner",
    passed: p.owner.team.length > 0 && p.owner.email.includes("@"),
  }),
  (p) => ({
    policy: "id-is-domain-scoped",
    passed: p.id.startsWith(`${p.domain}.`),
    message: `id must start with "${p.domain}."`,
  }),
  (p) => {
    const personal = p.outputPorts.flatMap((port) => port.columns)
      .filter((c) => c.classification.endsWith("personal"));
    return {
      policy: "personal-data-retention",
      passed: personal.length === 0 || p.retentionDays <= 730,
      message: `products with personal data may retain at most 730 days (columns: ${personal.map((c) => c.name).join(", ")})`,
    };
  },
  (p) => ({
    policy: "customer-id-convention",
    passed: p.outputPorts.every((port) =>
      port.columns.every((c) => !/customer/i.test(c.name) || c.name === "customer_id"),
    ),
    message: "use the shared customer_id column name so products join across domains",
  }),
  (p) => ({
    policy: "documented-columns",
    passed: p.outputPorts.every((port) => port.columns.every((c) => c.description.trim().length >= 10)),
  }),
];

export function evaluate(product: DataProduct): PolicyResult[] {
  return policies.map((check) => check(product));
}

export async function publish(product: DataProduct, catalog: { register(p: DataProduct): Promise<void> }): Promise<void> {
  const failures = evaluate(product).filter((r) => !r.passed);
  if (failures.length > 0) {
    const detail = failures.map((f) => `- ${f.policy}${f.message ? `: ${f.message}` : ""}`).join("\n");
    throw new Error(`Data product ${product.id} violates governance policies:\n${detail}`);
  }
  await catalog.register(product);
}

// Usage: the checkout team publishes its orders product from its own repository's CI pipeline.
const orders: DataProduct = {
  id: "checkout.orders",
  domain: "checkout",
  owner: { team: "checkout", email: "checkout-team@example.com" },
  description: "One row per paid order, including discounts as applied at checkout.",
  freshnessSloMinutes: 15,
  retentionDays: 730,
  inputs: [],
  outputPorts: [{
    name: "orders_v2",
    kind: "table",
    schemaVersion: "2.1.0",
    columns: [
      { name: "order_id", type: "string", classification: "internal", description: "Checkout order identifier" },
      { name: "customer_id", type: "string", classification: "personal", description: "Shared customer key across domains" },
      { name: "discount_cents", type: "int64", classification: "internal", description: "Total discount applied at checkout" },
      { name: "paid_at", type: "timestamp", classification: "internal", description: "When payment was captured, UTC" },
    ],
  }],
};

await publish(orders, { register: async (p) => console.log(`registered ${p.id}`) });
```

नीतियाँ छोटी हैं, और यही बात है। शासन इसका स्वामी है कि *क्या* सत्य होना चाहिए (व्यक्तिगत डेटा का retention सीमित है, ग्राहक keys एक नाम साझा करती हैं); platform हर बदलाव पर जाँचें चलाता है; domain टीम बाक़ी सब तय करती है। `customer-id-convention` नियम cross-domain joins के लिए एक [पब्लिश्ड लैंग्वेज](../पब्लिश्ड-लैंग्वेज/) का उदाहरण है। तोड़ने वाले schema बदलाव एक नया output port version बनते हैं, जिसे उपभोक्ता pin कर सकते हैं, बहुत कुछ APIs के लिए [कंज़्यूमर-ड्रिवन कॉन्ट्रैक्ट](../कंज़्यूमर-ड्रिवन-कॉन्ट्रैक्ट/) की तरह।

## कब उपयोग करें

- आपके संगठन में कई domains और टीमें हैं, और एक केंद्रीय डेटा टीम नए datasets के लिए bottleneck बन गई है।
- domain टीमें पहले से अपनी परिचालन सेवाओं की स्वामी हैं और उनके पास कुछ डेटा इंजीनियरिंग कौशल है, या विकसित कर सकती हैं।
- डेटा गुणवत्ता समस्याएँ producers द्वारा ऐसी चीज़ें बदलने तक जाती हैं जिनकी एक downstream केंद्रीय टीम व्याख्या करती है।
- आप भंडारण, pipelines, cataloging, और access नियंत्रण के लिए पक्की सड़कें बनाने के लिए एक वास्तविक platform टीम को वित्तपोषित कर सकते हैं।
- नेतृत्व केवल tooling नहीं, स्वामित्व और प्रोत्साहन बदलने को तैयार है।

## कब उपयोग न करें

- आपकी कंपनी छोटी है, एक या दो उत्पाद टीमों के साथ; स्पष्ट स्वामित्व वाला एक अकेला अच्छी तरह चलाया warehouse सस्ता और तेज़ है।
- domain टीमों के पास डेटा उत्पादों का स्वामित्व लेने की कोई क्षमता या अधिदेश नहीं, इसलिए “स्वामित्व” केवल नाम का होगा।
- कोई self-serve platform नहीं और उसके लिए कोई बजट नहीं; हर टीम से अपनी pipelines बनाने को कहना एक खंडित दलदल उत्पन्न करता है।
- आपकी मुख्य समस्या एक तकनीकी है (धीमी queries, भंडारण लागत)। Data Mesh संगठनात्मक स्केलिंग को संबोधित करता है, engine प्रदर्शन को नहीं।
- मज़बूत केंद्रीय नियमन एक अकेली टीम को हर dataset नियंत्रित करने की माँग करता है, और शासन मॉडल संघीय नहीं हो सकता।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| केंद्रीय टीम को एक bottleneck के रूप में हटाता है | महत्वपूर्ण संगठनात्मक बदलाव और कार्यकारी समर्थन चाहिए |
| डेटा उन लोगों के स्वामित्व में है जो उसे समझते हैं | domain टीमें नए कौशल और on-call कर्तव्य लेती हैं |
| गुणवत्ता सुधरती है क्योंकि producers उपभोक्ताओं के प्रति जवाबदेह हैं | अगर platform कमज़ोर है तो domains में दोहराया प्रयास |
| स्वचालन के ज़रिए वैश्विक नियम संगत रूप से लागू | cross-domain संगति शासन के वास्तव में मानकों पर सहमत होने पर निर्भर करती है |
| domains की संख्या के साथ स्केल होता है | सफलता मापना कठिन; मौजूदा silos का नाम बदलकर उसे mesh कहना आसान |

केंद्रीय तनाव स्वायत्तता और अंतरसंचालनीयता के बीच है। स्वामित्व को domains तक धकेलें और आपको गति और जवाबदेही मिलती है, लेकिन हर domain डेटा को अपने तरीक़े से मॉडल करेगा जब तक कुछ साझा मानक न टिकें। मानकों को बहुत दूर धकेलें और आपने केंद्रीय टीम को एक शासन समिति के रूप में फिर से बना दिया है। वैश्विक नीतियों को कम रखें, उन्हें निष्पादन योग्य बनाएँ, और platform में तब तक निवेश करें जब तक सही काम करना सबसे आसान काम भी न हो।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **दो या तीन domains से शुरू करें।** प्रेरित टीमों और वास्तविक उपभोक्ताओं वाले producers चुनें। स्केल करने से पहले platform सिद्ध करें।
- **स्रोत-संरेखित को उपभोक्ता-संरेखित उत्पादों से अलग करें।** स्रोत-संरेखित उत्पाद एक domain के तथ्यों को दर्पण करते हैं; उपभोक्ता-संरेखित (aggregates, features) उस domain के स्वामित्व में हैं जिसे उनकी ज़रूरत है।
- **output ports को APIs की तरह मानें।** schemas version करें, deprecations घोषित करें, और पुराने versions को एक परिभाषित खिड़की तक जीवित रखें।
- **service-level उद्देश्य प्रकाशित करें।** ताज़गी, पूर्णता, और उपलब्धता लक्ष्य उपभोक्ताओं को तय करने देते हैं कि एक उत्पाद पर निर्भर होना है या नहीं।
- **एक catalog को एक mesh न समझें।** एक catalog उत्पादों को खोजने योग्य बनाता है; स्वामित्व और शासन उन्हें भरोसेमंद बनाते हैं।
- **[कॉनवे का नियम](../कॉनवे-का-नियम/) पर नज़र रखें।** डेटा उत्पाद टीम सीमाओं को दर्पण करेंगे, इसलिए ख़राब खींची टीम सीमाएँ ख़राब खींचे डेटा उत्पाद उत्पन्न करती हैं।
- **एक साझा केंद्रीय pipeline repository से बचें।** अगर हर domain का transformation कोड अभी भी एक टीम के स्वामित्व वाली एक repository में रहता है, तो स्वामित्व नहीं हिला।

## ज्ञात उपयोग

- ज़माक Dehghani ने Thoughtworks clients के साथ दृष्टिकोण विकसित किया और इसे martinfowler.com पर अपने 2019 और 2020 के लेखों और अपनी 2022 की पुस्तक में दस्तावेज़ित किया।
- माइक्रोसॉफ़्ट का Cloud Adoption Framework अपने cloud-scale analytics परिदृश्य के हिस्से के रूप में data mesh मार्गदर्शन शामिल करता है।
- डेटाब्रिक्स और Snowflake जैसे व्यावसायिक lakehouse और warehouse platforms अपनी सेवाओं पर डेटा उत्पाद और domain-स्तरीय साझाकरण लागू करने के लिए संदर्भ सामग्री प्रकाशित करते हैं।

## संबंधित पैटर्न

- [डेटा लेक](../डेटा-लेक/): वह केंद्रीकृत भंडार जिसके विरुद्ध Data Mesh प्रतिक्रिया करता है; एक mesh अभी भी domain स्वामित्व द्वारा विभाजित lake भंडारण उपयोग कर सकता है।
- [डेटा लेकहाउस](../डेटा-लेकहाउस/): self-serve platform के लिए एक सामान्य भंडारण और query परत।
- [बाउंडेड कॉन्टेक्स्ट](../बाउंडेड-कॉन्टेक्स्ट/): domain-driven design सीमा जो आमतौर पर एक डेटा उत्पाद के domain को परिभाषित करती है।
- [प्लेटफ़ॉर्म टीम](../प्लेटफ़ॉर्म-टीम/): वह टीम प्रकार जो self-serve डेटा platform बनाता है।
- [स्ट्रीम-अलाइन्ड टीम](../स्ट्रीम-अलाइन्ड-टीम/): वह टीम प्रकार जो domain डेटा उत्पादों का स्वामी है।
- [कॉनवे का नियम](../कॉनवे-का-नियम/): समझाता है कि डेटा आर्किटेक्चर टीम संरचना का अनुसरण क्यों करता है, वह अवलोकन जिसे Data Mesh काम में लाता है।
- [पब्लिश्ड लैंग्वेज](../पब्लिश्ड-लैंग्वेज/): साझा पहचानकर्ता और formats जो उत्पादों को अंतरसंचालनीय बनाते हैं।
- [कंज़्यूमर-ड्रिवन कॉन्ट्रैक्ट](../कंज़्यूमर-ड्रिवन-कॉन्ट्रैक्ट/): output port schemas को सुरक्षित रूप से विकसित करने की एक तकनीक।

## संदर्भ और आगे पढ़ने के लिए

- Zhamak Dehghani, *Data Mesh: Delivering Data-Driven Value at Scale*, O'Reilly Media, 2022। <https://www.oreilly.com/library/view/data-mesh/9781492092384/>
- Zhamak Dehghani, “How to Move Beyond a Monolithic Data Lake to a Distributed Data Mesh”, martinfowler.com, 2019। <https://martinfowler.com/articles/data-monolith-to-mesh.html>
- Zhamak Dehghani, “Data Mesh Principles and Logical Architecture”, martinfowler.com, 2020। <https://martinfowler.com/articles/data-mesh-principles.html>
- Microsoft, “What is a data mesh?”, Cloud Adoption Framework। <https://learn.microsoft.com/en-us/azure/cloud-adoption-framework/scenarios/cloud-scale-analytics/architectures/what-is-data-mesh>
- Matthew Skelton और Manuel Pais, *Team Topologies*, IT Revolution, 2019, उन टीम प्रकारों के लिए जिन पर एक mesh निर्भर करता है।
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003, bounded contexts और published languages के लिए।
- Joe Reis और Matt Housley, *Fundamentals of Data Engineering*, O'Reilly Media, 2022, जो Data Mesh को दूसरे डेटा आर्किटेक्चरों के बीच रखती है। <https://www.oreilly.com/library/view/fundamentals-of-data-engineering/9781098108298/>
- Wikipedia, “Data mesh”। <https://en.wikipedia.org/wiki/Data_mesh>
