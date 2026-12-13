---
title: एट्रिब्यूट-आधारित एक्सेस कंट्रोल
slug: एट्रिब्यूट-आधारित-एक्सेस-कंट्रोल
category: security
kind: pattern
summary: हर पहुँच अनुरोध को विषय, संसाधन, क्रिया, और वातावरण के attributes पर policies का मूल्यांकन करके तय करें।
aliases:
  - गुण-आधारित पहुँच नियंत्रण
  - एट्रिब्यूट-बेस्ड एक्सेस कंट्रोल
  - एबीएसी
  - नीति-आधारित पहुँच नियंत्रण
  - Attribute-Based Access Control
  - ABAC
  - Policy-based access control
tags:
  - authorization
  - access-control
  - policy
  - compliance
related:
  - रोल-आधारित-एक्सेस-कंट्रोल
  - रिलेशनशिप-आधारित-एक्सेस-कंट्रोल
  - पॉलिसी-एन्फ़ोर्समेंट-पॉइंट
  - पॉलिसी-ऐज़-कोड
  - स्पेसिफ़िकेशन
  - ज़ीरो-ट्रस्ट-आर्किटेक्चर
  - फ़ेल-सेफ़-डिफ़ॉल्ट
---
# एट्रिब्यूट-आधारित एक्सेस कंट्रोल

## सारांश

Attribute-based access control (ABAC) attributes पर नियमों का मूल्यांकन करके एक अनुरोध को अनुमति देता या अस्वीकार करता है: विषय के गुण (विभाग, clearance, रोज़गार प्रकार), संसाधन के (स्वामी, वर्गीकरण, क्षेत्र, राशि), क्रिया के (पढ़ना, अनुमोदन, export), और वातावरण के (समय, network, device स्थिति)। “क्या इस उपयोगकर्ता का सही role है?” पूछने के बजाय, ABAC पूछता है “क्या इस अनुरोध के बारे में तथ्य policy को संतुष्ट करते हैं?”। NIST Special Publication 800-162 मानक संदर्भ है।

## अन्य नाम

एबीएसी (ABAC), नीति-आधारित पहुँच नियंत्रण (policy-based access control, PBAC)। कुछ vendors ABAC और संबंध-आधारित मॉडलों दोनों के लिए “fine-grained authorization” ढीले ढंग से उपयोग करते हैं।

## उद्देश्य

पहुँच नियमों को उन गुणों के संदर्भ में व्यक्त करें जो वास्तव में एक अनुरोध को स्वीकार्य बनाते हैं, ताकि नए उपयोगकर्ता, संसाधन, और परिस्थितियाँ मौजूदा policy से कवर हों बिना किसी के एक नया role बनाए या एक पहुँच सूची संपादित किए।

## समस्या

एक अस्पताल का clinical records सिस्टम [रोल-आधारित एक्सेस कंट्रोल](../रोल-आधारित-एक्सेस-कंट्रोल/) उपयोग करता है: डॉक्टर मरीज़ records पढ़ सकते हैं, नर्सें उन्हें पढ़ और टिप्पणी कर सकती हैं, billing कर्मचारी billing codes पढ़ सकते हैं। फिर वास्तविक आवश्यकताएँ आती हैं।

एक डॉक्टर एक मरीज़ का chart केवल तब पढ़ सकता है जब वह मरीज़ डॉक्टर के विभाग में भर्ती हो, या एक आपातकाल में, जिस स्थिति में पहुँच को समीक्षा के लिए चिह्नित किया जाना चाहिए। psychiatric या substance-use चिह्नित records को एक अतिरिक्त सहमति attribute चाहिए। contractors केवल अस्पताल-प्रबंधित devices से records तक पहुँच सकते हैं। शोधकर्ता केवल अपने अनुमोदित अध्ययन में नामांकित मरीज़ों के records पढ़ सकते हैं, और केवल de-identified fields।

टीम roles आज़माती है: `cardiology-doctor`, `cardiology-doctor-emergency`, `contractor-nurse-onsite`। role गिनती 300 पार कर जाती है और फिर भी “मरीज़ का वर्तमान ward” व्यक्त नहीं कर सकती क्योंकि वह हर घंटे बदलता है और record का गुण है, उपयोगकर्ता का नहीं। हर नए नियम का मतलब नए roles, नए assignments, और एक समीक्षा है जिसे कोई पूरा नहीं कर सकता। यह role विस्फोट है, और यह संकेत है कि निर्णय उन attributes पर निर्भर है जिन्हें RBAC नहीं देख सकता।

## संदर्भ और प्रभावी कारक

- **नियम संसाधन और क्षण पर निर्भर हैं,** केवल इस पर नहीं कि उपयोगकर्ता कौन है: एक record की संवेदनशीलता, एक invoice की राशि, दिन का समय, वह network जिससे अनुरोध आया।
- **attributes पहले से मौजूद हैं** HR सिस्टमों, identity provider, संसाधन metadata, और device प्रबंधन में। उन्हें roles में कॉपी करना उनकी नक़ल बनाता है और उन्हें पुराना होने देता है।
- **policies बदलती हैं** विनियमों के साथ, और अनुपालन टीमें उन्हें role matrices के बजाय नियमों के रूप में पढ़ना और समीक्षा करना चाहती हैं।
- **निर्णय समझाने योग्य होने चाहिए।** “अस्वीकृत क्योंकि record का वर्गीकरण प्रतिबंधित है और device अप्रबंधित है” auditors और support कर्मचारियों के लिए उत्पादित किया जाना चाहिए।
- **attribute गुणवत्ता।** एक निर्णय उतना ही भरोसेमंद है जितना उसका सबसे कम विश्वसनीय attribute। एक उपयोगकर्ता के विभाग का दावा कौन करता है, और यह कितना ताज़ा है?
- **प्रदर्शन।** हर अनुरोध पर कई स्रोतों से attributes लाना latency लेता है।
- **समीक्षा-योग्यता।** मुक्त-रूप नियम आश्चर्यजनक तरीक़ों से अंतःक्रिया कर सकते हैं; उल्टे “इस record को कौन पढ़ सकता है?” का उत्तर देना कठिन हो सकता है।

## समाधान

पहुँच को **policies** के रूप में वर्णित करें: नियम जो attribute शर्तों को एक प्रभाव (permit या deny) के साथ जोड़ते हैं। हर अनुरोध के लिए, चार श्रेणियों के attributes एकत्र करें, हर लागू policy का मूल्यांकन करें, और परिणामों को एक घोषित **combining algorithm** जैसे “deny overrides” (कोई भी लागू deny जीतता है) या “permit overrides” के साथ जोड़ें। अगर कुछ लागू नहीं होता, तो डिफ़ॉल्ट deny है।

NIST SP 800-162 और [XACML](https://en.wikipedia.org/wiki/XACML) मानक प्रतिभागियों का वर्णन एक architecture के रूप में करते हैं जिसे [पॉलिसी एन्फ़ोर्समेंट पॉइंट](../पॉलिसी-एन्फ़ोर्समेंट-पॉइंट/) प्रविष्टि गहराई से कवर करती है:

- **विषय attributes**: पहचान, विभाग, clearance, रोज़गार प्रकार, सौंपे roles (roles कई में से एक attribute बन जाते हैं)।
- **संसाधन attributes**: स्वामी, वर्गीकरण, tenant, क्षेत्र, स्थिति, राशि।
- **क्रिया attributes**: अनुरोधित operation, जैसे `read`, `annotate`, `export`।
- **वातावरण attributes**: समय, network क्षेत्र, device अनुपालन, ख़तरा स्तर, आपातकालीन मोड।
- **Policy**: लक्ष्यों (वे किन अनुरोधों पर लागू होते हैं), शर्तों, और प्रभावों वाले नियमों का एक समूह।
- **Policy decision point (PDP)**: attributes के विरुद्ध policies का मूल्यांकन करता है और एक निर्णय लौटाता है, अक्सर “इस पहुँच को समीक्षा के लिए log करें” जैसे दायित्वों के साथ।
- **Policy information point (PIP)**: वे attributes लाता है जो अनुरोध नहीं ले गया।
- **Policy enforcement point (PEP)**: अनुरोध को बीच में रोकता है, PDP से पूछता है, और उत्तर लागू करता है।
- **Policy administration point (PAP)**: जहाँ policies लिखी, versioned, और deploy की जाती हैं।

## संरचना

```mermaid
flowchart LR
    Req[Request: subject, action, resource] --> PEP[Policy enforcement point]
    PEP -->|decision request| PDP[Policy decision point]
    PDP --> PIP[Policy information points]
    PIP --> HR[(HR / identity provider)]
    PIP --> Meta[(Resource metadata)]
    PIP --> Env[(Device and network context)]
    PAP[Policy administration point] -->|versioned policies| PDP
    PDP -->|permit or deny plus obligations| PEP
    PEP -->|allowed| Res[Protected resource]
```

प्रवर्तन बिंदु PDP को जो भी attributes उसके पास हैं भेजता है। PDP बाक़ी को information points के ज़रिए हल करता है, हर उस policy का मूल्यांकन करता है जिसका लक्ष्य मेल खाता है, प्रभावों को जोड़ता है, और किसी भी दायित्व के साथ एक निर्णय लौटाता है। policies administration point से versioned artifacts के रूप में आती हैं, application deployments से स्वतंत्र। छोटे सिस्टमों में ये सभी भूमिकाएँ एक library कॉल में रहती हैं; बड़े में वे अलग सर्विसें हैं।

## उदाहरण

यह TypeScript ख़ाका typed attributes, policy लक्ष्यों, deny-overrides संयोजन, दायित्वों, और व्याख्याओं के साथ एक छोटा ABAC engine लागू करता है, ऊपर के अस्पताल नियमों पर लागू।

```typescript
interface Subject {
  id: string;
  roles: readonly string[];
  department: string;
  employment: "staff" | "contractor";
  studyIds: readonly string[];
}

interface PatientRecord {
  patientId: string;
  admittedDepartment: string | null;
  sensitivity: "normal" | "restricted";
  restrictedConsentOnFile: boolean;
  studyIds: readonly string[];
}

interface Environment {
  now: Date;
  deviceManaged: boolean;
  emergencyOverride: boolean;
}

type Action = "read" | "annotate" | "export";

interface AccessRequest {
  subject: Subject;
  action: Action;
  resource: PatientRecord;
  environment: Environment;
}

type Effect = "permit" | "deny";

interface Policy {
  id: string;
  description: string;
  effect: Effect;
  appliesTo: (r: AccessRequest) => boolean; // target
  condition: (r: AccessRequest) => boolean;
  obligations?: readonly string[];
}

interface Decision {
  effect: Effect;
  reasons: string[];
  obligations: string[];
}

export function decide(policies: readonly Policy[], request: AccessRequest): Decision {
  const permits: Policy[] = [];
  const denies: Policy[] = [];
  for (const policy of policies) {
    if (!policy.appliesTo(request) || !policy.condition(request)) continue;
    (policy.effect === "deny" ? denies : permits).push(policy);
  }
  if (denies.length > 0) {
    return { effect: "deny", reasons: denies.map((p) => p.id), obligations: [] };
  }
  if (permits.length > 0) {
    return {
      effect: "permit",
      reasons: permits.map((p) => p.id),
      obligations: [...new Set(permits.flatMap((p) => p.obligations ?? []))],
    };
  }
  return { effect: "deny", reasons: ["no-applicable-policy"], obligations: [] };
}

const isClinician = (r: AccessRequest) => r.subject.roles.some((x) => x === "doctor" || x === "nurse");

export const clinicalPolicies: readonly Policy[] = [
  {
    id: "treating-department",
    description: "Clinicians may read and annotate records of patients admitted to their department",
    effect: "permit",
    appliesTo: (r) => isClinician(r) && (r.action === "read" || r.action === "annotate"),
    condition: (r) => r.resource.admittedDepartment === r.subject.department,
  },
  {
    id: "break-glass",
    description: "In an emergency, doctors may read any record; access is flagged for review",
    effect: "permit",
    appliesTo: (r) => r.subject.roles.includes("doctor") && r.action === "read",
    condition: (r) => r.environment.emergencyOverride,
    obligations: ["flag-for-privacy-review", "notify-patient-privacy-office"],
  },
  {
    id: "research-study",
    description: "Researchers may export records of patients enrolled in their approved study",
    effect: "permit",
    appliesTo: (r) => r.subject.roles.includes("researcher") && r.action === "export",
    condition: (r) => r.resource.studyIds.some((s) => r.subject.studyIds.includes(s)),
    obligations: ["deidentify-output"],
  },
  {
    id: "restricted-needs-consent",
    description: "Restricted records require consent on file, unless in emergency",
    effect: "deny",
    appliesTo: (r) => r.resource.sensitivity === "restricted",
    condition: (r) => !r.resource.restrictedConsentOnFile && !r.environment.emergencyOverride,
  },
  {
    id: "contractors-managed-devices",
    description: "Contractors may only use managed devices",
    effect: "deny",
    appliesTo: (r) => r.subject.employment === "contractor",
    condition: (r) => !r.environment.deviceManaged,
  },
];
```

records API पर उपयोग। handler प्रमाणित session, record store, और gateway द्वारा सेट device स्थिति header से attributes जोड़ता है, फिर निर्णय और उसके दायित्व लागू करता है।

```typescript
declare function loadRecord(patientId: string): Promise<PatientRecord & { body: unknown }>;
declare function recordAuditEvent(event: Record<string, unknown>): Promise<void>;

const obligationHandlers: Record<string, (req: AccessRequest) => Promise<void>> = {
  "flag-for-privacy-review": (req) => recordAuditEvent({ type: "break-glass", subject: req.subject.id, patient: req.resource.patientId }),
  "notify-patient-privacy-office": async () => { /* enqueue a notification */ },
  "deidentify-output": async () => { /* handled by the export pipeline */ },
};

export async function readChart(subject: Subject, patientId: string, environment: Environment) {
  const record = await loadRecord(patientId);
  const request: AccessRequest = { subject, action: "read", resource: record, environment };
  const decision = decide(clinicalPolicies, request);

  await recordAuditEvent({ subject: subject.id, patientId, ...decision });
  if (decision.effect === "deny") {
    throw new Error(`Access denied (${decision.reasons.join(", ")})`);
  }
  for (const obligation of decision.obligations) {
    const handler = obligationHandlers[obligation];
    if (!handler) throw new Error(`Cannot fulfill obligation ${obligation}`); // fail closed
    await handler(request);
  }
  return record.body;
}

const drPatel: Subject = { id: "u-311", roles: ["doctor"], department: "cardiology", employment: "staff", studyIds: [] };
await readChart(drPatel, "p-7781", { now: new Date(), deviceManaged: true, emergencyOverride: false });
```

कोई प्रति-विभाग roles नहीं। जब Dr. Patel के मरीज़ को oncology में स्थानांतरित किया जाता है, तो record का `admittedDepartment` बदलता है और उनकी पहुँच अगले अनुरोध पर समाप्त हो जाती है, बिना किसी administrator क्रिया के। दायित्व permit जितने ही मायने रखते हैं: अगर प्रवर्तन बिंदु “समीक्षा के लिए चिह्नित करें” पूरा नहीं कर सकता, तो उसे अस्वीकार करना चाहिए।

## कब उपयोग करें

- पहुँच संसाधन या संदर्भ के गुणों (वर्गीकरण, राशि, क्षेत्र, समय, device) पर निर्भर है जो उपयोगकर्ता assignments से स्वतंत्र रूप से बदलते हैं।
- आप role विस्फोट से लड़ रहे हैं: roles ने विभाग, क्षेत्र, या सीमाएँ encode करना शुरू कर दिया है।
- विनियम व्यावसायिक शब्दों में व्यक्त नियम माँगते हैं जिनकी अनुपालन कर्मचारी समीक्षा कर सकें, जैसे डेटा निवास या need-to-know।
- कई applications को एक ही नियम सुसंगत रूप से लागू करने हैं, इसलिए आप एक policy परिभाषा और एक निर्णय सर्विस चाहते हैं।
- एक [ज़ीरो ट्रस्ट आर्किटेक्चर](../ज़ीरो-ट्रस्ट-आर्किटेक्चर/) हर अनुरोध को network स्थान के बजाय पहचान, device, और संदर्भ पर आँकने की माँग करता है।

## कब उपयोग न करें

- पहुँच वास्तव में कुछ स्थिर कार्य भूमिकाओं का अनुसरण करती है। [रोल-आधारित एक्सेस कंट्रोल](../रोल-आधारित-एक्सेस-कंट्रोल/) प्रशासित और audit करने में सरल है।
- पहुँच objects के बीच साझाकरण और समावेशन (folders, टीमें, एक सहकर्मी के साथ साझा दस्तावेज़) का अनुसरण करती है। एक graph को attributes के रूप में encode करना अटपटा है; [रिलेशनशिप-आधारित एक्सेस कंट्रोल](../रिलेशनशिप-आधारित-एक्सेस-कंट्रोल/) उपयोग करें।
- आपको कुशलता से वह सब सूचीबद्ध करना है जिस तक एक उपयोगकर्ता पहुँच सकता है। मनमानी attribute शर्तों को queries में उलटना कठिन है।
- जिन attributes पर आप निर्भर होंगे वे अविश्वसनीय, बिना स्वामी, या पुराने हैं। ख़राब attributes आत्मविश्वासी ग़लत निर्णय देते हैं।
- बिना policy विशेषज्ञों वाली एक छोटी टीम। मुक्त-रूप policies में सूक्ष्म टकराव उगते हैं जिन पर एक घटना तक कोई ध्यान नहीं देता।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| role विस्फोट के बिना संदर्भगत नियम सीधे व्यक्त करता है | “X तक कौन पहुँच सकता है?” या “Y किस तक पहुँच सकता है?” का उत्तर देना कठिन |
| नए उपयोगकर्ता और संसाधन मौजूदा policies से कवर होते हैं | निर्णय कई attribute स्रोतों की गुणवत्ता और ताज़गी पर निर्भर हैं |
| policies समीक्षा योग्य व्यावसायिक नियम हैं, कोड से अलग | policy अंतःक्रियाएँ और combining algorithms लेखकों को आश्चर्यचकित कर सकते हैं |
| device स्थिति और समय जैसी वातावरण शर्तों का समर्थन करता है | attribute lookups हर अनुरोध में latency और विफलता मोड जोड़ते हैं |
| roles को अभी भी attributes के रूप में उपयोग किया जा सकता है | सुरक्षित होने के लिए policy परीक्षण, versioning, और tooling चाहिए |

केंद्रीय तनाव अभिव्यंजकता और विश्लेषण-योग्यता के बीच है। एक policy जितनी स्वतंत्रता से attributes जोड़ सकती है, आपको उतने कम roles और अपवाद चाहिए, और उन उल्टे प्रश्नों का उत्तर देना उतना कठिन हो जाता है जो auditors और उपयोगकर्ता पूछते हैं: इस record को कौन देख सकता है, और क्यों? policies को कम और संरचित रखें, एक ऐसी policy भाषा पसंद करें जिसके अर्थ का विश्लेषण किया जा सके (Cedar इसके लिए डिज़ाइन की गई थी), और अपेक्षित निर्णयों के साथ ठोस अनुरोधों का एक test suite रखें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **डिफ़ॉल्ट deny।** जब कोई policy लागू नहीं होती, या एक attribute हल नहीं किया जा सकता, अस्वीकार करें ([फ़ेल-सेफ़ डिफ़ॉल्ट](../फ़ेल-सेफ़-डिफ़ॉल्ट/) देखें)।
- **एक combining algorithm जान-बूझकर चुनें** और इसे प्रलेखित करें। Deny-overrides सामान्य सुरक्षित विकल्प है।
- **अपने attribute प्राधिकारियों को जानें।** विषय attributes identity provider या HR सिस्टम से आने चाहिए, हस्ताक्षरित या भरोसेमंद चैनलों पर लाए, कभी client द्वारा नियंत्रित अनुरोध parameters से नहीं।
- **policies को कोड मानें**: उन्हें version करें, समीक्षा करें, अनुरोधों और अपेक्षित परिणामों की tables के साथ परखें, और applications से अलग deploy करें ([पॉलिसी ऐज़ कोड](../पॉलिसी-ऐज़-कोड/) देखें)।
- **query में सूचियाँ छानें।** “मुझे वे सभी records दिखाओ जो मैं पढ़ सकता हूँ” के लिए, हर record लोड करने और हर एक को जाँचने के बजाय policy को एक डेटाबेस filter में अनुवाद करें (partial evaluation)।
- **कारण लौटाएँ।** प्रति निर्णय एक व्याख्या debugging, audit, और support के लिए आवश्यक है।
- **डिफ़ॉल्ट रूप से attributes cache करें, निर्णय नहीं।** cached निर्णय उन attribute बदलावों से अधिक जीते हैं जिन्हें उन्हें रद्द करना चाहिए था।

## ज्ञात उपयोग

- एडब्ल्यूएस Identity and Access Management principals और संसाधनों पर tags के ज़रिए ABAC का समर्थन करता है, जिनकी policy शर्तों में तुलना की जाती है।
- ओपन Policy Agent, एक Cloud Native Computing Foundation project, JSON इनपुट attributes पर Rego में लिखी policies का मूल्यांकन करता है।
- सीडार, AWS की एक open-source policy भाषा जिसे Amazon Verified Permissions उपयोग करता है, औपचारिक विश्लेषण tooling के साथ role और attribute दोनों शर्तों का समर्थन करती है।
- एक्सएसीएमएल 3.0, OASIS मानक, एक XML policy भाषा और कई उद्यम उत्पादों द्वारा उपयोग किया PEP, PDP, PIP, और PAP architecture परिभाषित करता है।
- माइक्रोसॉफ़्ट Entra ID Conditional Access tokens जारी करने से पहले उपयोगकर्ता, device, स्थान, और जोखिम attributes का मूल्यांकन करता है।

## संबंधित पैटर्न

- [रोल-आधारित एक्सेस कंट्रोल](../रोल-आधारित-एक्सेस-कंट्रोल/): सरल मॉडल जिसे ABAC सामान्यीकृत करता है; एक role एक विषय attribute है।
- [रिलेशनशिप-आधारित एक्सेस कंट्रोल](../रिलेशनशिप-आधारित-एक्सेस-कंट्रोल/): attribute predicates के बजाय एक graph में संबंधों पर निर्णय लेता है।
- [पॉलिसी एन्फ़ोर्समेंट पॉइंट](../पॉलिसी-एन्फ़ोर्समेंट-पॉइंट/): अवरोधन बिंदु जो अनुरोधों को decision point पर भेजता है और उसका उत्तर लागू करता है।
- [पॉलिसी ऐज़ कोड](../पॉलिसी-ऐज़-कोड/): tests के साथ version control में ABAC policies प्रबंधित करने का अभ्यास।
- [स्पेसिफ़िकेशन](../स्पेसिफ़िकेशन/): संयोजन योग्य predicates के लिए एक domain-स्तरीय पैटर्न; ABAC नियम अक्सर एक अनुरोध पर specifications जैसे दिखते हैं।
- [ज़ीरो ट्रस्ट आर्किटेक्चर](../ज़ीरो-ट्रस्ट-आर्किटेक्चर/): attribute-चालित, प्रति-अनुरोध निर्णयों पर निर्भर है।
- [फ़ेल-सेफ़ डिफ़ॉल्ट](../फ़ेल-सेफ़-डिफ़ॉल्ट/): वह नियम कि अनुपस्थित attributes और अलागू policies अस्वीकार करती हैं।

## संदर्भ और आगे पढ़ने के लिए

- Vincent C. Hu, David Ferraiolo, Rick Kuhn, Adam Schnitzer, Kenneth Sandlin, Robert Miller, और Karen Scarfone, “Guide to Attribute Based Access Control (ABAC) Definition and Considerations”, NIST Special Publication 800-162, 2014, 2019 में अद्यतन। <https://csrc.nist.gov/pubs/sp/800/162/upd2/final>
- OASIS, “eXtensible Access Control Markup Language (XACML) Version 3.0”, OASIS Standard, 2013। <https://docs.oasis-open.org/xacml/3.0/xacml-3.0-core-spec-os-en.html>
- Scott Rose, Oliver Borchert, Stu Mitchell, और Sean Connelly, “Zero Trust Architecture”, NIST Special Publication 800-207, 2020। <https://doi.org/10.6028/NIST.SP.800-207>
- AWS, AWS Identity and Access Management User Guide, attribute-based access control पर खंड। <https://docs.aws.amazon.com/IAM/latest/UserGuide/introduction_attribute-based-access-control.html>
- Open Policy Agent दस्तावेज़ीकरण। <https://www.openpolicyagent.org/docs/latest/>
- Cedar policy भाषा। <https://www.cedarpolicy.com/>
- OWASP, “Authorization Cheat Sheet”, OWASP Cheat Sheet Series। <https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html>
- Wikipedia, “Attribute-based access control”। <https://en.wikipedia.org/wiki/Attribute-based_access_control>
