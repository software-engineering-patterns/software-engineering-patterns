---
title: कॉन्टेक्स्ट मैप
slug: कॉन्टेक्स्ट-मैप
category: domain-driven-design
kind: pattern
summary: हर bounded context और उनके बीच के वास्तविक संबंधों का दस्तावेज़ीकरण करें, जिसमें यह भी शामिल है कि कौन किस पर निर्भर है और मॉडलों का अनुवाद कैसे होता है।
aliases:
  - संदर्भ मानचित्र
  - कॉन्टेक्स्ट मैप
  - संदर्भ मानचित्रण
  - Context Map
  - Context Mapping
tags:
  - domain-modeling
  - strategic-design
  - integration
  - team-organization
related:
  - बाउंडेड-कॉन्टेक्स्ट
  - सर्वव्यापी-भाषा
  - एंटी-करप्शन-लेयर
  - शेयर्ड-कर्नेल
  - कस्टमर-सप्लायर
  - कन्फ़ॉर्मिस्ट
  - ओपन-होस्ट-सर्विस
  - पब्लिश्ड-लैंग्वेज
---
# कॉन्टेक्स्ट मैप

## सारांश

एक context map एक सिस्टम में शामिल सभी [बाउंडेड कॉन्टेक्स्ट](../बाउंडेड-कॉन्टेक्स्ट/) और उनके बीच संबंधों का एक विवरण है: कौन सा संदर्भ upstream है, कौन सा downstream, कहाँ मॉडल साझा होते हैं, कहाँ उनका अनुवाद होता है, और टीमें कैसे सहयोग करती हैं। यह क्षेत्र को वैसा दर्ज करता है जैसा वह है, वैसा नहीं जैसा कोई चाहता है। यह आमतौर पर एक diagram और प्रति संबंध कुछ वाक्य है, और बढ़ते रूप से एक मशीन-पठनीय file जिसे tests जाँच सकते हैं।

## अन्य नाम

संदर्भ मानचित्रण (Context Mapping), जो मानचित्र बनाने और बनाए रखने की गतिविधि का नाम है।

## उद्देश्य

मॉडलों के बीच की सीमाओं, और उन सीमाओं के पार राजनीतिक और तकनीकी संबंधों को स्पष्ट बनाएँ, ताकि टीमें देख सकें कि अनुवाद कहाँ होता है, कौन क्या बदल सकता है, और दूसरी टीमों पर निर्भर रहने से कौन से जोखिम आते हैं।

## समस्या

एक logistics कंपनी में एक दर्जन टीमें हैं। हर एक ने अपने क्षेत्र के अंदर अच्छा मॉडलिंग कार्य किया है। फिर same-day delivery देने का एक project Orders, Routing, Fleet, Billing, और एक third-party mapping provider को छूता है, और कोई सरल प्रश्नों का उत्तर नहीं दे सकता। क्या Routing सीधे Orders टीम की `Address` class उपयोग करता है, या अपनी? अगर Orders एक field का नाम बदलता है, तो कौन टूटता है? क्या Fleet API कुछ ऐसा है जिसमें Routing बदलाव माँग सकता है, या उसे जो मिलता है वह लेना होगा? क्या mapping provider का डेटा मॉडल Routing के कोड में रिस रहा है?

उत्तर मौजूद हैं, लोगों के दिमाग़ों में बिखरे हुए। कुछ ग़लत हैं। Routing टीम मानती है कि उसका Fleet के साथ अगली तिमाही एक नया field पाने का समझौता है; Fleet टीम ने इसके बारे में कभी नहीं सुना। Billing चुपचाप Orders से एक library import करता है, इसलिए वह किसी के सोचने से कहीं अधिक कसकर जुड़ा है। हर टीम का मॉडल आंतरिक रूप से संगत है, लेकिन पूरा सिस्टम एक अमानचित्रित परिदृश्य है, और एकीकरण projects उन्हीं छिपी निर्भरताओं पर ठोकर खाते रहते हैं।

समस्या स्वयं सीमाएँ नहीं है। यह है कि उनकी प्रकृति अदृश्य है, इसलिए योजना, अनुमान, और जोखिम आकलन सभी अनुमानों पर टिके हैं।

## संदर्भ और प्रभावी कारक

- **संदर्भ स्वतंत्र नहीं हैं।** वास्तविक सिस्टमों को एक-दूसरे से डेटा और व्यवहार चाहिए, इसलिए हर सीमा के पार एक संबंध है।
- **संबंध आंशिक रूप से तकनीकी और आंशिक रूप से संगठनात्मक हैं।** क्या आप दूसरी टीम से एक बदलाव माँग सकते हैं यह प्राथमिकताओं, बजट, और शक्ति पर निर्भर करता है, केवल APIs पर नहीं।
- **upstream निर्णय downstream फैलते हैं।** एक संदर्भ जिस पर दूसरे निर्भर हैं उन्हें आकार देता है, चाहे कोई भी पक्ष इसे स्वीकार करे या नहीं।
- **ईमानदार मानचित्र असहज होते हैं।** “हम ERP सिस्टम के conformist हैं” या “यह हिस्सा एक big ball of mud है” स्वीकार करना विफलता की स्वीकृति जैसा लग सकता है।
- **मानचित्र पुराने हो जाते हैं।** सीमाएँ और संबंध पुनर्गठनों, नए vendors, और refactoring के साथ बदलते हैं।
- **लोगों को संबंधों के लिए एक साझा शब्दावली चाहिए।** संबंध के प्रकारों के नामों के बिना, हर चर्चा शून्य से शुरू होती है।

## समाधान

Evans का नुस्ख़ा, अपने शब्दों में: खेल में हर मॉडल की पहचान करें और हर bounded context को एक नाम दें, [सर्वव्यापी भाषा](../सर्वव्यापी-भाषा/) के हिस्से के रूप में। फिर उनके बीच संपर्क बिंदुओं का वर्णन करें, किसी भी संचार के लिए स्पष्ट अनुवाद की रूपरेखा बनाते हुए और किसी भी साझाकरण को उजागर करते हुए। मौजूदा भूभाग का मानचित्र बनाएँ; रूपांतरण बाद में उठाएँ।

हर संबंध की एक दिशा है। **upstream** संदर्भ downstream को प्रभावित करता है: इसके बदलाव downstream को तोड़ सकते हैं या बदलाव के लिए बाध्य कर सकते हैं। **downstream** संदर्भ इस पर निर्भर है। Evans की संबंध पैटर्नों की सूची, उनके 2015 के *Domain-Driven Design Reference* में विस्तारित, आपको सामान्य आकारों के नाम देती है:

- **[पार्टनरशिप](../पार्टनरशिप/)**: दो टीमें साथ सफल या विफल होती हैं, इसलिए वे योजना और एकीकरण का निकट समन्वय करती हैं।
- **[शेयर्ड कर्नेल](../शेयर्ड-कर्नेल/)**: दो संदर्भ मॉडल का एक छोटा, स्पष्ट रूप से सहमत हिस्सा साझा करते हैं, केवल दोनों टीमों की सहमति से बदला गया।
- **[कस्टमर-सप्लायर](../कस्टमर-सप्लायर/)**: downstream टीम की ज़रूरतों को upstream टीम की योजना में ध्यान में रखा जाता है, बातचीत से तय प्राथमिकताओं और स्वीकृति tests के साथ।
- **[कन्फ़ॉर्मिस्ट](../कन्फ़ॉर्मिस्ट/)**: downstream टीम upstream मॉडल को जैसा है वैसा अपनाती है, क्योंकि उसके पास इसे प्रभावित करने का कोई लाभ नहीं और अनुवाद लागत के लायक नहीं।
- **[एंटी-करप्शन लेयर](../एंटी-करप्शन-लेयर/)**: downstream टीम upstream मॉडल को अपने से बाहर रखने के लिए एक अनुवादक परत बनाती है।
- **[ओपन होस्ट सर्विस](../ओपन-होस्ट-सर्विस/)**: upstream संदर्भ विशेष एकीकरणों के बजाय सभी उपभोक्ताओं को एक सुपरिभाषित protocol देता है।
- **[पब्लिश्ड लैंग्वेज](../पब्लिश्ड-लैंग्वेज/)**: एक प्रलेखित साझा विनिमय प्रारूप (अक्सर Open Host Service के साथ उपयोग), जैसे एक उद्योग schema।
- **[सेपरेट वेज़](../सेपरेट-वेज़/)**: संदर्भ बिल्कुल एकीकृत नहीं हैं, क्योंकि लाभ लागत को उचित नहीं ठहराता।
- **[बिग बॉल ऑफ़ मड](../बिग-बॉल-ऑफ़-मड/)**: मिश्रित, असंगत मॉडलों वाला सिस्टम का एक हिस्सा; इसके चारों ओर एक सीमा खींचें और इसे फैलने न दें।

प्रतिभागी हैं संदर्भ, स्वामी टीमें, संबंध (हर एक दिशा और पैटर्न के साथ), और एकीकरण तंत्र (APIs, events, साझा libraries, अनुवादक)। स्वयं मानचित्र artifact है, वहाँ रखा जहाँ टीमें उसे देखेंगी।

## संरचना

```mermaid
flowchart LR
    Orders["Orders (core)"]
    Routing["Routing (core)"]
    Fleet["Fleet"]
    Billing["Billing"]
    Maps["Mapping provider (external)"]
    ERP["Legacy ERP"]

    Orders -- "U / D: Open Host Service + Published Language" --> Routing
    Fleet -- "U / D: Customer-Supplier" --> Routing
    Maps -- "U / D: Anti-Corruption Layer in Routing" --> Routing
    Orders -- "U / D: Shared Kernel (Money, Address)" --- Billing
    ERP -- "U / D: Conformist" --> Billing
```

तीर upstream से downstream की ओर इंगित करते हैं। हर label संबंध पैटर्न का नाम देता है और, जहाँ उपयोगी हो, अनुवाद कहाँ रहता है। मानचित्र एक नज़र में दिखाता है कि Routing की तीन upstream निर्भरताएँ हैं और वह बाहरी provider से एक anti-corruption layer से अपनी रक्षा करता है, और कि Billing ERP का conformist है, जो चर्चा के लायक एक ज्ञात जोखिम है। यह एक जीवित रेखाचित्र है, औपचारिक विनिर्देश नहीं; Brandolini की सलाह है कि आज जो सच है वह बनाएँ, कमियों सहित।

## उदाहरण

एक wiki पर एक diagram सड़ जाता है। कई टीमें अब मानचित्र को repository में डेटा के रूप में रखती हैं, उससे diagrams render करती हैं, और एक architecture test जोड़ती हैं जो तब विफल होता है जब कोड एक ऐसी निर्भरता उगाता है जिसे मानचित्र घोषित नहीं करता। उदाहरण TypeScript में वह दृष्टिकोण दिखाता है।

```typescript
// architecture/context-map.ts
export type ContextName = "orders" | "routing" | "fleet" | "billing" | "mapsProvider" | "erp";

export type Relationship =
  | { kind: "partnership"; between: [ContextName, ContextName] }
  | { kind: "sharedKernel"; between: [ContextName, ContextName]; sharedModule: string }
  | { kind: "customerSupplier"; upstream: ContextName; downstream: ContextName }
  | { kind: "conformist"; upstream: ContextName; downstream: ContextName }
  | { kind: "anticorruptionLayer"; upstream: ContextName; downstream: ContextName; translatorModule: string }
  | { kind: "openHostService"; upstream: ContextName; downstream: ContextName; publishedLanguage?: string }
  | { kind: "separateWays"; between: [ContextName, ContextName] };

export interface BoundedContextInfo {
  owner: string;
  subdomain: "core" | "supporting" | "generic";
  external?: boolean;
}

export const contexts: Record<ContextName, BoundedContextInfo> = {
  orders: { owner: "team-checkout", subdomain: "core" },
  routing: { owner: "team-dispatch", subdomain: "core" },
  fleet: { owner: "team-fleet", subdomain: "supporting" },
  billing: { owner: "team-finance", subdomain: "supporting" },
  mapsProvider: { owner: "vendor", subdomain: "generic", external: true },
  erp: { owner: "it-operations", subdomain: "generic", external: true },
};

export const relationships: Relationship[] = [
  { kind: "openHostService", upstream: "orders", downstream: "routing", publishedLanguage: "orders-events-v2" },
  { kind: "customerSupplier", upstream: "fleet", downstream: "routing" },
  { kind: "anticorruptionLayer", upstream: "mapsProvider", downstream: "routing", translatorModule: "routing/acl/maps" },
  { kind: "sharedKernel", between: ["orders", "billing"], sharedModule: "shared-kernel/money-address" },
  { kind: "conformist", upstream: "erp", downstream: "billing" },
];
```

एक छोटा फ़ंक्शन मानचित्र से “क्या संदर्भ A, संदर्भ B पर निर्भर हो सकता है?” का उत्तर देता है, और एक architecture test इसे वास्तविक import graph के विरुद्ध चलाता है। import graph एक dependency analyzer जैसे एक उपकरण से आएगा; यहाँ इसे सीधे पास किया गया है।

```typescript
// architecture/check-dependencies.ts
import { relationships, type ContextName, type Relationship } from "./context-map";

export interface ImportEdge {
  fromContext: ContextName;
  toContext: ContextName;
  fromFile: string;
}

function permits(rel: Relationship, edge: ImportEdge): boolean {
  switch (rel.kind) {
    case "partnership":
    case "sharedKernel":
      return rel.between.includes(edge.fromContext) && rel.between.includes(edge.toContext);
    case "anticorruptionLayer":
      // Only the translator module may touch the upstream model.
      return rel.downstream === edge.fromContext && rel.upstream === edge.toContext
        && edge.fromFile.startsWith(rel.translatorModule);
    case "customerSupplier":
    case "conformist":
    case "openHostService":
      return rel.downstream === edge.fromContext && rel.upstream === edge.toContext;
    case "separateWays":
      return false;
  }
}

export function undeclaredDependencies(edges: ImportEdge[]): ImportEdge[] {
  return edges.filter(
    (edge) => edge.fromContext !== edge.toContext && !relationships.some((rel) => permits(rel, edge)),
  );
}

export function toMermaid(): string {
  const lines = ["flowchart LR"];
  for (const rel of relationships) {
    if ("upstream" in rel) lines.push(`  ${rel.upstream} -- "${rel.kind}" --> ${rel.downstream}`);
    else lines.push(`  ${rel.between[0]} -- "${rel.kind}" --- ${rel.between[1]}`);
  }
  return lines.join("\n");
}
```

test मानचित्र को एक सुरक्षा-रेलिंग में बदलता है। जब Routing में कोई anti-corruption layer के बाहर mapping provider के SDK types import करता है, या Billing Fleet को बुलाना शुरू करता है, तो build एक संदेश के साथ विफल होता है जो बताता है कि कौन सा संबंध अनुपस्थित है।

```typescript
// architecture/context-map.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { undeclaredDependencies, type ImportEdge } from "./check-dependencies";

test("code dependencies match the context map", () => {
  const edges: ImportEdge[] = [
    { fromContext: "routing", toContext: "orders", fromFile: "routing/inbound/order-events.ts" },
    { fromContext: "routing", toContext: "mapsProvider", fromFile: "routing/acl/maps/geocoder.ts" },
    { fromContext: "routing", toContext: "mapsProvider", fromFile: "routing/domain/route-planner.ts" },
    { fromContext: "billing", toContext: "fleet", fromFile: "billing/fuel-surcharge.ts" },
  ];

  const violations = undeclaredDependencies(edges).map((e) => `${e.fromFile} -> ${e.toContext}`);

  assert.deepEqual(violations, [
    "routing/domain/route-planner.ts -> mapsProvider", // provider model leaking past the ACL
    "billing/fuel-surcharge.ts -> fleet",              // relationship nobody declared
  ]);
});
```

test को जान-बूझकर विफलताओं के साथ दिखाया गया है, ताकि आप देख सकें कि यह क्या पकड़ता है। हर उल्लंघन एक bug के बजाय एक बातचीत की शुरुआत है: या तो कोड ग़लत है, या मानचित्र पुराना है और टीमों को एक नए संबंध पर सहमत होना है। यही एक context map का वास्तविक मूल्य है। यह अंतर्निहित निर्भरताओं को स्पष्ट निर्णयों में बदलता है।

## कब उपयोग करें

- एक से अधिक bounded context मौजूद है, विशेष रूप से जब वे अलग टीमों के स्वामित्व में हों।
- आप एक एकीकरण project, एक migration, या एक विघटन की योजना बना रहे हैं, और आपको जानना है कि जोखिम और अनुवाद लागत कहाँ हैं।
- नए टीम सदस्य, architects, या managers पूछते रहते हैं “कौन किस पर निर्भर है?”
- आप बाहरी या legacy सिस्टमों के साथ एकीकृत करते हैं और आपको तय करना है कि अनुरूप होना, अनुवाद करना, या अलग रहना है।
- टीमों के बीच इस बारे में छिपे या विवादित समझौते हैं कि कौन किसके लिए क्या बदलता है।

## कब उपयोग न करें

- एक bounded context वाला एकल-टीम सिस्टम; मानचित्र बनाने के लिए कुछ नहीं।
- एक लक्ष्य architecture चित्र के रूप में जो वर्तमान स्थिति को अनदेखा करता है। आज के एक ईमानदार मानचित्र से शुरू करें, फिर ज़रूरत हो तो एक अलग भविष्य मानचित्र बनाएँ।
- एक अलग architecture समूह द्वारा बनाए रखे एक भारी उद्यम artifact के रूप में। एक मानचित्र जिसे स्वामी टीमें संपादित नहीं करतीं जल्दी पुराना हो जाता है।
- बात करने के विकल्प के रूप में। मानचित्र समझौते दर्ज करता है; यह उन्हें बनाता नहीं।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| युग्मन और अनुवाद बिंदुओं को दृश्यमान बनाता है | ईमानदारी से बनाने और वर्तमान रखने में प्रयास लगता है |
| टीमों को संबंध प्रकारों के लिए साझा नाम देता है | संगठनात्मक वास्तविकताएँ लिखने में अटपटी हो सकती हैं |
| अस्थिर upstreams पर conformist निर्भरताओं जैसे जोखिम सामने लाता है | diagrams उन संबंधों का अति-सरलीकरण करते हैं जो सुविधा द्वारा भिन्न होते हैं |
| ACLs, shared kernels, और टीम संरचना पर निर्णयों का मार्गदर्शन करता है | एक पुराना मानचित्र बिना मानचित्र से अधिक भ्रमित करता है |
| कोड के रूप में रखे जाने पर स्वचालित रूप से जाँचा जा सकता है | मशीन-जाँचे मानचित्रों को ऐसे tooling चाहिए जो आपके module layout को समझे |

केंद्रीय तनाव सटीकता और लागत के बीच है। एक context map तभी उपयोगी है जब वह सच बताए, शक्ति और legacy के बारे में असहज सच सहित, और सच बदलता रहता है। मानचित्र को छोटा, कोड के निकट, उस पर की टीमों के स्वामित्व में, और जब भी कोई संबंध बदले समीक्षित रखें। एक मोटा, वर्तमान मानचित्र एक सटीक, अप्रचलित मानचित्र को हराता है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **जो है उसका मानचित्र बनाएँ, जो होना चाहिए उसका नहीं।** Evans इस बारे में स्पष्ट हैं: पहले मौजूदा भूभाग का वर्णन करें, और बाद में रूपांतरणों की योजना बनाएँ।
- **हर संबंध के लिए दिशा दर्ज करें।** “U” और “D” labels (upstream और downstream) सबसे उपयोगी अकेली टिप्पणी हैं।
- **अनुवाद बिंदु नोट करें।** दिखाएँ कि एक [एंटी-करप्शन लेयर](../एंटी-करप्शन-लेयर/) कहाँ रहती है और एक [पब्लिश्ड लैंग्वेज](../पब्लिश्ड-लैंग्वेज/) कहाँ उपयोग होती है।
- **टीम संबंधों पर भी टिप्पणी करें।** Customer-Supplier और Conformist उतना ही टीम गतिशीलता का वर्णन करते हैं जितना कोड का। अगर एक प्रमुख upstream अनुत्तरदायी है, तो मानचित्र को यह कहना चाहिए।
- **subdomain वर्गीकरण के साथ जोड़ें।** संदर्भों को core, supporting, या generic के रूप में चिह्नित करना ([कोर डोमेन](../कोर-डोमेन/) देखें) दिखाता है कि conformist संबंध कहाँ स्वीकार्य हैं और कहाँ ख़तरनाक।
- **workshops उपयोग करें।** हर टीम के प्रतिनिधियों के साथ context mapping sessions, अक्सर [इवेंट स्टॉर्मिंग](../इवेंट-स्टॉर्मिंग/) के बाद, संबंधों को जल्दी सामने लाते हैं।
- **tooling मौजूद है।** Context Mapper context maps के लिए एक domain-विशिष्ट भाषा देता है और diagrams उत्पन्न करता है; DDD Crew एक मुफ़्त context mapping cheat sheet प्रकाशित करता है।

## ज्ञात उपयोग

- एवन्स के *Domain-Driven Design* ने संबंध पैटर्नों के साथ context maps प्रस्तुत किए; 2015 के *Domain-Driven Design Reference* ने सूची में Partnership और Big Ball of Mud जोड़े।
- अल्बर्टो Brandolini के InfoQ लेख ने context mapping को एक व्यावहारिक, workshop-अनुकूल गतिविधि के रूप में लोकप्रिय बनाया।
- कॉन्टेक्स्ट मैपर, एक open-source मॉडलिंग framework, context maps के लिए एक DSL (domain-विशिष्ट भाषा) देता है और उससे diagrams उत्पन्न करता है।
- डीडीडी Crew का GitHub पर context-mapping repository संबंध पैटर्नों का एक व्यापक रूप से उपयोग किया संदर्भ card देता है।

## संबंधित पैटर्न

- [बाउंडेड कॉन्टेक्स्ट](../बाउंडेड-कॉन्टेक्स्ट/): मानचित्र के nodes।
- [सर्वव्यापी भाषा](../सर्वव्यापी-भाषा/): संदर्भ नाम और संबंध नाम साझा शब्दावली का हिस्सा बनते हैं।
- [एंटी-करप्शन लेयर](../एंटी-करप्शन-लेयर/): एक downstream संबंध जो एक विदेशी मॉडल का अनुवाद करता है।
- [शेयर्ड कर्नेल](../शेयर्ड-कर्नेल/): एक संबंध जहाँ दो संदर्भ मॉडल के एक छोटे हिस्से के सह-स्वामी हैं।
- [कस्टमर-सप्लायर](../कस्टमर-सप्लायर/): एक upstream टीम जो downstream ज़रूरतों के लिए योजना बनाती है।
- [कन्फ़ॉर्मिस्ट](../कन्फ़ॉर्मिस्ट/): एक downstream टीम जो upstream मॉडल को अपरिवर्तित अपनाती है।
- [ओपन होस्ट सर्विस](../ओपन-होस्ट-सर्विस/) और [पब्लिश्ड लैंग्वेज](../पब्लिश्ड-लैंग्वेज/): एक upstream जो सभी उपभोक्ताओं को एक protocol और प्रारूप देता है।
- [सेपरेट वेज़](../सेपरेट-वेज़/) और [पार्टनरशिप](../पार्टनरशिप/): कोई एकीकरण नहीं और पूर्ण समन्वय के दो छोर।

## संदर्भ और आगे पढ़ने के लिए

- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003, अध्याय 14, “Maintaining Model Integrity”। <https://www.informit.com/store/domain-driven-design-tackling-complexity-in-the-heart-9780321125217>
- Eric Evans, *Domain-Driven Design Reference: Definitions and Pattern Summaries*, Domain Language, 2015। <https://www.domainlanguage.com/ddd/reference/>
- Alberto Brandolini, “Strategic Domain Driven Design with Context Mapping”, InfoQ, 2009। <https://www.infoq.com/articles/ddd-contextmapping/>
- Vaughn Vernon, *Implementing Domain-Driven Design*, Addison-Wesley, 2013, अध्याय 3, “Context Maps”। <https://www.informit.com/store/implementing-domain-driven-design-9780321834577>
- Vaughn Vernon, *Domain-Driven Design Distilled*, Addison-Wesley, 2016। <https://www.informit.com/store/domain-driven-design-distilled-9780134434421>
- Vlad Khononov, *Learning Domain-Driven Design*, O'Reilly, 2021।
- DDD Crew, “Context Mapping”, GitHub। <https://github.com/ddd-crew/context-mapping>
- Context Mapper दस्तावेज़ीकरण, “Context Map”। <https://contextmapper.org/docs/context-map/>
- Microsoft, “Use domain analysis to model microservices”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/microservices/model/domain-analysis>
