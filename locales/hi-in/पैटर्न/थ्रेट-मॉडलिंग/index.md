---
title: थ्रेट मॉडलिंग
slug: थ्रेट-मॉडलिंग
category: security
kind: pattern
summary: एक सिस्टम बनाने या बदलने से पहले, नक़्शा बनाएँ कि डेटा उसमें कैसे चलता है, व्यवस्थित रूप से पूछें कि क्या ग़लत हो सकता है, और तय करें कि आप हर ख़तरे के बारे में क्या करेंगे।
aliases:
  - ख़तरा मॉडलिंग
  - थ्रेट मॉडलिंग
  - वास्तुशिल्पीय जोखिम विश्लेषण
  - स्ट्राइड विश्लेषण
  - Threat Modeling
  - Architectural Risk Analysis
  - STRIDE Analysis
tags:
  - secure-design
  - risk-analysis
  - stride
  - architecture
related:
  - डिफ़ेंस-इन-डेप्थ
  - न्यूनतम-विशेषाधिकार-का-सिद्धांत
  - ज़ीरो-ट्रस्ट-आर्किटेक्चर
  - पूर्ण-मध्यस्थता
  - इनपुट-वैलिडेशन
  - ऑडिट-ट्रेल
  - डिफ़ॉल्ट-रूप-से-सुरक्षित
  - आर्किटेक्चर-डिसीज़न-रिकॉर्ड
---
# थ्रेट मॉडलिंग

## सारांश

Threat modeling सुरक्षा के बारे में एक संरचित डिज़ाइन-समय वार्तालाप है। आप चित्र बनाते हैं कि सिस्टम कैसे काम करता है, अपने घटकों, डेटा प्रवाहों, और भरोसे की सीमाओं के साथ, फिर उस चित्र पर STRIDE जैसी एक checklist के साथ चलते हैं यह खोजने के लिए कि एक हमलावर क्या कर सकता है, और हर ख़तरे के लिए एक निर्णय दर्ज करते हैं: कम करें, समाप्त करें, स्थानांतरित करें, या स्वीकार करें। output एक छोटा, जीवित दस्तावेज़ है जो अस्पष्ट चिंता को ठोस डिज़ाइन बदलावों के एक क्रमबद्ध backlog में बदलता है।

## अन्य नाम

वास्तुशिल्पीय जोखिम विश्लेषण (architectural risk analysis), सुरक्षा डिज़ाइन समीक्षा (security design review)। एक विशेष विधि उपयोग करने वाली टीमें अक्सर गतिविधि का नाम उसी पर रखती हैं: “एक STRIDE session”, “PASTA करना”, या गोपनीयता-केंद्रित समीक्षाओं के लिए “LINDDUN”।

## उद्देश्य

सुरक्षा दोषों को तब खोजें जब वे अभी भी ठीक करने में सस्ते हों, production के बजाय whiteboard पर, इस बारे में स्पष्ट रूप से तर्क करके कि आप क्या सुरक्षित कर रहे हैं, कौन इस पर हमला कर सकता है, भरोसा कहाँ हाथ बदलता है, और कौन से बचाव किन ख़तरों को संबोधित करते हैं।

## समस्या

आपकी टीम एक e-commerce platform में self-service refunds जोड़ रही है। ग्राहक वेब app में “Refund माँगें” पर click करते हैं; एक refund सर्विस ऑर्डर जाँचती है, भुगतान provider को कॉल करती है, और ledger डेटाबेस में एक record लिखती है। support agents एक आंतरिक console से भी refunds जारी कर सकते हैं। feature तीन sprints में ship होता है।

टीम में कोई लापरवाह नहीं है। API इनपुट सत्यापित करती है, डेटाबेस parameterized queries उपयोग करता है, और हर endpoint एक login माँगता है। फिर भी किसी ने वे प्रश्न नहीं पूछे जो इस feature के लिए मायने रखते हैं। क्या एक ग्राहक URL में एक ID बदलकर किसी और के ऑर्डर के लिए refund माँग सकता है? क्या वही refund समानांतर में दो बार जमा करके दो बार भुगतान करवाया जा सकता है? अगर एक support agent एक मित्र को एक धोखाधड़ी वाला refund जारी करता है, तो क्या कोई सिद्ध कर सकता है कि किसने किया? क्या भुगतान provider का webhook अपना हस्ताक्षर सत्यापित करता है, या सर्विस internet पर किसी से भी एक जाली “refund सफल” संदेश स्वीकार करेगी? क्या आंतरिक console उस network पर भरोसा करता है जिस पर वह बैठा है?

उनमें से हर एक coding bug के बजाय एक डिज़ाइन दोष है। code review और scanners डिज़ाइन दोष खोजने में कमज़ोर हैं, क्योंकि कोड ईमानदारी से एक ऐसे डिज़ाइन को लागू करता है जिसने हमले पर कभी विचार नहीं किया। penetration testing उनमें से कुछ खोजती है, लेकिन केवल सिस्टम बनने के बाद, जब सुधार का मतलब डेटा मॉडल को फिर से काम करना हो सकता है। एक जान-बूझकर कदम के बिना जो स्वयं डिज़ाइन के विरुद्ध “क्या ग़लत हो सकता है?” पूछे, सुरक्षा इस पर निर्भर है कि सही क्षण पर सही प्रश्न किसे संयोग से सूझता है।

## संदर्भ और प्रभावी कारक

- **डिज़ाइन दोष बाद में ठीक करने में अधिक महँगे हैं।** एक प्राधिकरण जाँच को स्थानांतरित करना या एक idempotency key जोड़ना एक आरेख पर एक छोटा बदलाव और production में एक migration है।
- **सुरक्षा विशेषज्ञता दुर्लभ है।** अधिकांश टीमें हर डिज़ाइन चर्चा में एक सुरक्षा विशेषज्ञ नहीं रख सकतीं, इसलिए विधि को सामान्य engineers के लिए काम करना होगा।
- **हमलावर सिस्टमों में सोचते हैं।** वे घटकों और भरोसे की सीमाओं के पार छोटी कमज़ोरियों को जोड़ते हैं, जिसे एक बार में एक file की समीक्षा प्रकट नहीं करती।
- **विचार-मंथन असमान है।** असंरचित “एक hacker की तरह सोचो” sessions वे ख़तरे खोजते हैं जिनके बारे में लोग पहले से जानते हैं और पूरी श्रेणियाँ छोड़ देते हैं।
- **समय सीमित है।** प्रति feature हफ़्तों लेने वाली एक विधि छोड़ दी जाएगी। इसे एक छोटे बदलाव के लिए एक घंटे तक घटना होगा।
- **हर ख़तरा एक सुधार के योग्य नहीं।** आपको ख़तरों को क्रमबद्ध करने और स्वीकृत जोखिमों को ईमानदारी से दर्ज करने का एक तरीक़ा चाहिए, ताकि मॉडल एक अंतहीन सूची उत्पन्न करने के बजाय निर्णय चलाए।

## समाधान

Adam Shostack threat modeling को चार प्रश्नों के रूप में सारांशित करते हैं, जिन्हें [Threat Modeling Manifesto](https://www.threatmodelingmanifesto.org/) भी अपनाता है:

1. **हम किस पर काम कर रहे हैं?** सिस्टम का एक मॉडल बनाएँ, आमतौर पर एक [data-flow diagram](https://en.wikipedia.org/wiki/Data-flow_diagram) जो बाहरी संस्थाओं (उपयोगकर्ता, third parties), प्रक्रियाओं (सर्विसें), डेटा stores, डेटा प्रवाहों, और [trust boundaries](https://en.wikipedia.org/wiki/Trust_boundary) को दिखाता है, वे रेखाएँ जहाँ डेटा या नियंत्रण अलग विशेषाधिकारों वाले पक्षों के बीच गुज़रता है।
2. **क्या ग़लत हो सकता है?** एक संरचित तकनीक के साथ आरेख पर चलें। सबसे आम [STRIDE](https://en.wikipedia.org/wiki/STRIDE_model) है, Microsoft पर Loren Kohnfelder और Praerit Garg द्वारा बनाया गया। हर अक्षर एक ख़तरा श्रेणी और उस सुरक्षा गुण का नाम देता है जिसका यह उल्लंघन करता है:
   - **Spoofing** (प्रतिरूपण) प्रमाणीकरण का उल्लंघन करता है।
   - **Tampering** (छेड़छाड़) अखंडता का उल्लंघन करता है।
   - **Repudiation** (अस्वीकरण) [non-repudiation](https://en.wikipedia.org/wiki/Non-repudiation) का उल्लंघन करता है: कोई एक क्रिया से इनकार करता है और आप अन्यथा सिद्ध नहीं कर सकते।
   - **Information disclosure** (सूचना प्रकटीकरण) गोपनीयता का उल्लंघन करता है।
   - **Denial of service** (सेवा अस्वीकृति) उपलब्धता का उल्लंघन करता है।
   - **Elevation of privilege** (विशेषाधिकार उन्नयन) प्राधिकरण का उल्लंघन करता है।
   दूसरी तकनीकों में [attack trees](https://en.wikipedia.org/wiki/Attack_tree), दुरुपयोग मामले, kill chains, और गोपनीयता ख़तरों के लिए LINDDUN शामिल हैं।
3. **हम इसके बारे में क्या करने जा रहे हैं?** हर ख़तरे के लिए, एक प्रतिक्रिया चुनें: इसे एक नियंत्रण से कम करें, feature या डेटा हटाकर इसे समाप्त करें, इसे किसी बेहतर स्थिति वाले को स्थानांतरित करें (एक भुगतान provider, एक बीमाकर्ता), या इसे स्वीकार करें और लिखें क्यों।
4. **क्या हमने अच्छा काम किया?** जाँचें कि हर ख़तरे का एक निर्णय है, कि शमन tickets और tests में बदल गए, और कि अगले बदलाव के बाद मॉडल अभी भी सिस्टम से मेल खाता है।

प्रतिभागी हैं:

- **सिस्टम मॉडल**: आरेख और इसकी element सूची, कोड के क़रीब रखी।
- **ख़तरा catalog**: तकनीक (STRIDE, attack trees) जो खोज को संरचित करती है।
- **ख़तरा register**: हर ख़तरा अपने प्रभावित element, rating, प्रतिक्रिया, स्वामी, और स्थिति के साथ।
- **सहभागी**: feature बनाने वाले engineers, एक सूत्रधार, और आदर्श रूप से सुरक्षा अनुभव वाला कोई। निर्माता सबसे अधिक मायने रखते हैं; वे जानते हैं कि कमज़ोरियाँ कहाँ दबी हैं।

एक उपयोगी परिशोधन **प्रति element STRIDE** है। हर श्रेणी हर element पर लागू नहीं होती: बाहरी संस्थाएँ ज़्यादातर spoofing और repudiation के अधीन हैं; डेटा प्रवाह tampering, information disclosure, और denial of service के; डेटा stores tampering, information disclosure, denial of service, और repudiation के जब वे logs रखते हैं; प्रक्रियाएँ सभी छह के। एक भरोसे की सीमा पार करना वह जगह है जहाँ ख़तरे केंद्रित होते हैं, इसलिए वहाँ से शुरू करें।

## संरचना

```mermaid
flowchart LR
    Customer([Customer browser])
    Agent([Support agent])
    Provider([Payment provider])
    subgraph Internet boundary
      Web[Web API]
    end
    subgraph Internal network
      Console[Support console]
      Refunds[Refund service]
      Ledger[(Ledger DB)]
      Audit[(Audit trail)]
    end
    Customer -- "refund request" --> Web
    Agent -- "manual refund" --> Console
    Web --> Refunds
    Console --> Refunds
    Refunds -- "charge reversal" --> Provider
    Provider -- "webhook" --> Refunds
    Refunds --> Ledger
    Refunds --> Audit
```

आरेख प्रश्न एक के लिए मॉडल है। एक सीमा बक्से को पार करने वाला हर तीर सभी प्रासंगिक STRIDE प्रश्न पूछने की एक जगह है। “ग्राहक से वेब API” spoofing (चुराया session) और elevation of privilege (दूसरे ग्राहक के ऑर्डर का refund) उठाता है। “भुगतान provider webhook” spoofing (जाली callbacks) और tampering उठाता है। “Support console” repudiation उठाता है, यही कारण है कि audit trail store आरेख पर दिखाई देता है। मॉडल को सुंदर होने की ज़रूरत नहीं; इसे इतना सटीक होना चाहिए कि टीम सहमत हो कि यह सिस्टम का वर्णन करता है।

## उदाहरण

ख़तरा मॉडल आमतौर पर दस्तावेज़ों या उपकरणों में रहते हैं, लेकिन सर्विस के बगल में कोड के रूप में एक हल्का मॉडल रखने के दो फ़ायदे हैं: यह डिज़ाइन बदलाव के उसी pull request में समीक्षित होता है, और एक build जाँच विफल हो सकती है जब एक ख़तरे का कोई निर्णय नहीं हो। यह TypeScript ख़ाका मॉडल से प्रति-element STRIDE उम्मीदवार उत्पन्न करता है और लागू करता है कि हर एक की छँटाई हुई है।

```typescript
type Stride =
  | "spoofing"
  | "tampering"
  | "repudiation"
  | "information-disclosure"
  | "denial-of-service"
  | "elevation-of-privilege";

type ElementKind = "external-entity" | "process" | "data-store" | "data-flow";

interface ModelElement {
  id: string;
  kind: ElementKind;
  description: string;
  crossesTrustBoundary?: boolean; // data flows: triage these first
  holdsLogs?: boolean;            // data stores that hold audit or log data
}

type Response =
  | { kind: "mitigate"; control: string; ticket: string }
  | { kind: "eliminate"; change: string }
  | { kind: "transfer"; to: string }
  | { kind: "accept"; rationale: string; approvedBy: string; reviewBy: string };

interface ThreatDecision {
  elementId: string;
  category: Stride;
  scenario: string;
  severity: "low" | "medium" | "high" | "critical";
  response: Response;
}

const applicable: Record<ElementKind, Stride[]> = {
  "external-entity": ["spoofing", "repudiation"],
  process: [
    "spoofing", "tampering", "repudiation",
    "information-disclosure", "denial-of-service", "elevation-of-privilege",
  ],
  "data-store": ["tampering", "information-disclosure", "denial-of-service"],
  "data-flow": ["tampering", "information-disclosure", "denial-of-service"],
};

export function candidateThreats(elements: ModelElement[]): Array<{ elementId: string; category: Stride }> {
  return elements.flatMap((element) => {
    const categories = [...applicable[element.kind]];
    if (element.kind === "data-store" && element.holdsLogs) categories.push("repudiation");
    return categories.map((category) => ({ elementId: element.id, category }));
  });
}

export function untriaged(elements: ModelElement[], decisions: ThreatDecision[]): string[] {
  const decided = new Set(decisions.map((d) => `${d.elementId}:${d.category}`));
  return candidateThreats(elements)
    .map((t) => `${t.elementId}:${t.category}`)
    .filter((key) => !decided.has(key));
}

export function expiredAcceptances(decisions: ThreatDecision[], today: Date): ThreatDecision[] {
  return decisions.filter(
    (d) => d.response.kind === "accept" && new Date(d.response.reviewBy) < today,
  );
}
```

refund feature का मॉडल और इसके कुछ निर्णय ऐसे दिखते हैं। सर्विस के suite में एक test मॉडल को एक द्वार में बदलता है।

```typescript
const refundModel: ModelElement[] = [
  { id: "customer", kind: "external-entity", description: "Customer in a browser" },
  { id: "support-agent", kind: "external-entity", description: "Employee using the support console" },
  { id: "refund-service", kind: "process", description: "Validates and executes refunds" },
  { id: "ledger-db", kind: "data-store", description: "Orders, payments, refunds" },
  { id: "audit-store", kind: "data-store", description: "Append-only audit trail", holdsLogs: true },
  { id: "provider-webhook", kind: "data-flow", description: "Provider to refund service", crossesTrustBoundary: true },
];

const refundDecisions: ThreatDecision[] = [
  {
    elementId: "refund-service",
    category: "elevation-of-privilege",
    scenario: "Customer changes orderId in POST /refunds to refund another customer's order",
    severity: "critical",
    response: { kind: "mitigate", control: "Check order.customerId === session.customerId in the service, not the UI", ticket: "PAY-412" },
  },
  {
    elementId: "provider-webhook",
    category: "tampering",
    scenario: "Attacker posts a forged 'refund.succeeded' webhook",
    severity: "high",
    response: { kind: "mitigate", control: "Verify HMAC signature and timestamp; reject replays older than 5 minutes", ticket: "PAY-415" },
  },
  {
    elementId: "support-agent",
    category: "repudiation",
    scenario: "Agent issues a refund to an accomplice and denies it",
    severity: "high",
    response: { kind: "mitigate", control: "Write actor, reason, and amount to the audit trail; second approval above $500", ticket: "PAY-418" },
  },
  {
    elementId: "refund-service",
    category: "denial-of-service",
    scenario: "Bot floods refund requests to exhaust provider rate limits",
    severity: "medium",
    response: { kind: "accept", rationale: "Per-account rate limit at the gateway already caps this", approvedBy: "security-lead", reviewBy: "2027-06-30" },
  },
  // ...one decision per remaining candidate
];

// threat-model.test.ts
const missing = untriaged(refundModel, refundDecisions);
if (missing.length > 0) {
  throw new Error(`Threat model has untriaged threats: ${missing.join(", ")}`);
}
const stale = expiredAcceptances(refundDecisions, new Date());
if (stale.length > 0) {
  throw new Error(`Accepted risks need review: ${stale.map((d) => d.scenario).join("; ")}`);
}
```

कोड आपके लिए ख़तरे नहीं खोजता; लोग session में वह करते हैं। यह जो करता है वह मॉडल को ईमानदार रखना है। मॉडल में एक नया डेटा store इसके ख़तरों की छँटाई किए बिना जोड़ना build तोड़ता है, और एक स्वीकृत जोखिम हमेशा जीने के बजाय चुपचाप समाप्त हो जाता है।

## कब उपयोग करें

- आप एक नया सिस्टम, सर्विस, या feature डिज़ाइन कर रहे हैं जो पैसा, व्यक्तिगत डेटा, credentials, या विशेषाधिकार प्राप्त operations संभालता है।
- एक बदलाव एक भरोसे की सीमा जोड़ता या स्थानांतरित करता है: एक नया बाहरी integration, एक सार्वजनिक endpoint, एक webhook, एक नया tenant मॉडल, या एक अलग network पर जाना।
- आप एक नया प्रमाणीकरण या प्राधिकरण तंत्र प्रस्तुत कर रहे हैं।
- अनुपालन या ग्राहक सुरक्षित डिज़ाइन का साक्ष्य माँगते हैं (उदाहरण के लिए, कई सुरक्षित विकास ढाँचे प्रलेखित ख़तरा विश्लेषण की अपेक्षा करते हैं)।
- एक घटना के बाद, उस दोष के सहोदर दोष खोजने के लिए जिसका शोषण हुआ।
- एक प्रमुख refactoring की शुरुआत में, जब डिज़ाइन वैसे भी बदलाव के लिए खुला है।

## कब उपयोग न करें

- एक एकबारगी द्वार के रूप में जिस पर सुरक्षा टीम अंत में मुहर लगाती है। डिज़ाइन स्थिर होने के बाद उत्पन्न एक मॉडल जोखिमों को घटाने के बजाय प्रलेखित करता है।
- एक मौजूदा भरोसे की सीमा के अंदर तुच्छ बदलावों के लिए जो कोई संवेदनशील डेटा नहीं छूते, जैसे एक पाठ बदलाव या समान व्यवहार वाली एक आंतरिक refactoring। मौजूदा मॉडल को केवल तब अपडेट करें जब आरेख बदले।
- सुरक्षित coding, निर्भरता scanning, या testing के विकल्प के रूप में। threat modeling डिज़ाइन दोष खोजता है; यह एक library में एक buffer overflow के बारे में कम कहता है।
- जब सिस्टम जानने वाला कोई उपस्थित नहीं होगा। दस्तावेज़ीकरण से बाहरी लोगों द्वारा बनाया एक मॉडल वास्तविक डेटा प्रवाहों को छोड़ देता है।
- हर कल्पनीय हमले का एक व्यापक catalog उत्पन्न करने के लिए। उन ख़तरों का लक्ष्य रखें जो इस सिस्टम के लिए मायने रखते हैं, क्रमबद्ध, निर्णयों के साथ।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| डिज़ाइन दोषों को जल्दी खोजता है, जब सुधार सस्ते हैं | engineering समय लेता है जो कुछ टीमों को अनुत्पादक लगता है |
| गैर-विशेषज्ञों को एक दोहराने योग्य विधि देता है (STRIDE, चार प्रश्न) | गुणवत्ता सूत्रधार और सहभागियों पर भारी रूप से निर्भर है |
| स्पष्ट, समीक्षा योग्य निर्णय उत्पन्न करता है, स्वीकृत जोखिमों सहित | सिस्टम बदलने के साथ मॉडल पुराने हो जाते हैं |
| टीम में साझा सुरक्षा समझ बनाता है | बिना अनुवर्ती कार्रवाई के checkbox काग़ज़ी कार्रवाई में बदल सकता है |
| इस सिस्टम के वास्तविक जोखिम द्वारा सुरक्षा काम को प्राथमिकता देता है | ratings व्यक्तिपरक हैं; टीमें गंभीरता पर बहस करती हैं |

केंद्रीय तनाव संपूर्णता और स्थिरता के बीच है। हर element और हर श्रेणी वाला एक कठोर मॉडल अधिक पकड़ता है, लेकिन इतना महँगा है कि टीमें इसे एक बार करती हैं और कभी अपडेट नहीं करतीं। हर सार्थक बदलाव के लिए किया एक त्वरित मॉडल प्रति session कम पकड़ता है, लेकिन वर्तमान रहता है और एक आदत बन जाता है। आदत को प्राथमिकता दें। Shostack की अपनी सलाह है कि कोई भी threat modeling कुछ नहीं से बेहतर है, और हर महत्वपूर्ण डिज़ाइन बदलाव के लिए whiteboard पर एक घंटे का session एक वर्ष में उस एक संपूर्ण अभ्यास से अधिक वास्तविक समस्याएँ खोजेगा जो पुराना हो जाता है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **आरेख से शुरू करें, और उस पर बहस करें।** सिस्टम कैसा दिखता है इस पर असहमति स्वयं एक खोज है। भरोसे की सीमाओं को स्पष्ट रूप से चिह्नित करें।
- **sessions को समयबद्ध करें।** प्रति feature साठ से नब्बे मिनट अच्छा काम करते हैं। पहले सीमाओं के पार element दर element जाएँ।
- **निर्णय दर्ज करें, केवल ख़तरे नहीं।** एक प्रतिक्रिया, स्वामी, और ticket के बिना एक ख़तरा शोर है। शमनों को tickets से और, जहाँ संभव हो, tests से जोड़ें।
- **स्वीकृति को स्पष्ट और अस्थायी बनाएँ।** स्वीकृत जोखिमों को एक नामित अनुमोदक और एक समीक्षा तिथि चाहिए, जैसा उदाहरण में है।
- **जब फिट हो तो STRIDE से अधिक उपयोग करें।** attack trees उच्च-मूल्य लक्ष्यों (“धन चुराओ”) के लिए उपयुक्त हैं; LINDDUN गोपनीयता प्रश्नों के लिए उपयुक्त है; दुरुपयोग मामले refunds और coupons जैसे व्यावसायिक तर्क के लिए उपयुक्त हैं।
- **मॉडल को कोड के साथ version करें।** repository में एक मॉडल डिज़ाइन के उसी pull request में अपडेट होता है। OWASP Threat Dragon और Microsoft Threat Modeling Tool जैसे उपकरण मॉडलों को files के रूप में संग्रहीत कर सकते हैं।
- **बदलाव के बाद फिर से जाँचें।** “क्या इस बदलाव ने आरेख बदला?” को डिज़ाइन समीक्षा में और वास्तुशिल्पीय बदलावों के लिए [कोड रिव्यू](../कोड-रिव्यू/) में एक प्रश्न बनाएँ।
- **सिखाने के लिए खेल बनाएँ।** Microsoft का Elevation of Privilege card game, Shostack द्वारा बनाया, एक टीम को शुरू करने का एक अच्छा तरीक़ा है।

## ज्ञात उपयोग

- माइक्रोसॉफ़्ट ने threat modeling को अपने Security Development Lifecycle (SDL) में एक आवश्यक गतिविधि बनाया और मुफ़्त Microsoft Threat Modeling Tool प्रकाशित करता है, जो STRIDE के इर्द-गिर्द बना है।
- ओवास्प Threat Dragon, एक open-source threat modeling उपकरण, और Threat Modeling Cheat Sheet का अनुरक्षण करता है।
- थ्रेट मॉडलिंग मैनिफ़ेस्टो (2020) अभ्यास के साझा मूल्यों और सिद्धांतों को पकड़ने के लिए Adam Shostack सहित अभ्यासकर्ताओं के एक समूह द्वारा लिखा गया था।
- लिंडन (LINDDUN), KU Leuven से, गोपनीयता ख़तरों पर एक STRIDE-जैसा दृष्टिकोण लागू करता है।

## संबंधित पैटर्न

- [डिफ़ेंस इन डेप्थ](../डिफ़ेंस-इन-डेप्थ/): threat modeling दिखाता है कि कहाँ एक अकेला नियंत्रण एक हमलावर और एक संपत्ति के बीच एकमात्र चीज़ है, जहाँ आप परतें जोड़ते हैं।
- [न्यूनतम विशेषाधिकार का सिद्धांत](../न्यूनतम-विशेषाधिकार-का-सिद्धांत/): कई elevation-of-privilege ख़तरे इस बात को घटाकर कम किए जाते हैं कि हर घटक क्या कर सकता है।
- [ज़ीरो ट्रस्ट आर्किटेक्चर](../ज़ीरो-ट्रस्ट-आर्किटेक्चर/): प्रतिक्रिया जब मॉडल दिखाता है कि आंतरिक network को एक भरोसे की सीमा माना जाता है जिसे वह बनाए नहीं रख सकता।
- [पूर्ण मध्यस्थता](../पूर्ण-मध्यस्थता/): हर अनुरोध पथ पर पाए elevation-of-privilege ख़तरों के लिए सामान्य शमन।
- [इनपुट वैलिडेशन](../इनपुट-वैलिडेशन/): एक सीमा पार करने वाले डेटा प्रवाहों पर tampering ख़तरों के लिए पहला शमन।
- [ऑडिट ट्रेल](../ऑडिट-ट्रेल/): repudiation ख़तरों के लिए मानक शमन; threat modeling आपको बताता है कि किन क्रियाओं को इसकी ज़रूरत है।
- [डिफ़ॉल्ट रूप से सुरक्षित](../डिफ़ॉल्ट-रूप-से-सुरक्षित/): configuration में पाए कई ख़तरों को अप्रासंगिक बनाता है।
- [आर्किटेक्चर डिसीज़न रिकॉर्ड](../आर्किटेक्चर-डिसीज़न-रिकॉर्ड/): स्वीकृत जोखिमों और प्रमुख शमनों के पीछे के तर्क के लिए एक स्वाभाविक घर।

## संदर्भ और आगे पढ़ने के लिए

- Adam Shostack, *Threat Modeling: Designing for Security*, Wiley, 2014। अभ्यास पर मानक पुस्तक, प्रति element STRIDE और चार-प्रश्न ढाँचे सहित। <https://shostack.org/books/threat-modeling-book>
- Adam Shostack, *Threats: What Every Engineer Should Learn from Star Wars*, Wiley, 2023।
- Izar Tarandach और Matthew J. Coles, *Threat Modeling: A Practical Guide for Development Teams*, O'Reilly, 2020।
- Frank Swiderski और Window Snyder, *Threat Modeling*, Microsoft Press, 2004।
- Tony UcedaVélez और Marco M. Morana, *Risk Centric Threat Modeling: Process for Attack Simulation and Threat Analysis*, Wiley, 2015। PASTA विधि का वर्णन करती है।
- Bruce Schneier, “Attack Trees”, *Dr. Dobb's Journal*, दिसंबर 1999।
- Threat Modeling Manifesto, 2020। <https://www.threatmodelingmanifesto.org/>
- OWASP, “Threat Modeling Cheat Sheet”। <https://cheatsheetseries.owasp.org/cheatsheets/Threat_Modeling_Cheat_Sheet.html>
- Microsoft, “Microsoft Threat Modeling Tool”, Microsoft Learn। <https://learn.microsoft.com/en-us/azure/security/develop/threat-modeling-tool>
- Wikipedia, “STRIDE model”। <https://en.wikipedia.org/wiki/STRIDE_model>
