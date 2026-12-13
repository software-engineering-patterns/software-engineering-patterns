---
title: फ़ीचर टीम
slug: फ़ीचर-टीम
category: organizational
kind: pattern
summary: एक दीर्घजीवी, cross-functional टीम जो पूरी ग्राहक सुविधाएँ उठाती है और सुविधा द्वारा छुए हर घटक को बदलती है, एक घटक की स्वामी होने और दूसरों की प्रतीक्षा करने के बजाय।
aliases:
  - फ़ीचर टीम
  - सुविधा टीम
  - क्रॉस-कंपोनेंट टीम
  - Feature Team
  - Cross-Component Team
tags:
  - team-organization
  - large-scale-agile
  - less
  - flow
related:
  - क्रॉस-फ़ंक्शनल-टीम
  - टू-पिज़्ज़ा-टीम
  - स्ट्रीम-अलाइन्ड-टीम
  - कॉम्प्लिकेटेड-सबसिस्टम-टीम
  - सामूहिक-कोड-स्वामित्व
  - कॉनवे-का-नियम
  - प्लेटफ़ॉर्म-टीम
  - वर्टिकल-स्लाइस-आर्किटेक्चर
---
# फ़ीचर टीम

## सारांश

एक feature टीम एक स्थिर, cross-functional टीम है जो backlog से एक ग्राहक-केंद्रित सुविधा लेती है और इसे शुरू से अंत तक वितरित करती है, जो भी घटक, परतें, और repositories सुविधा को चाहिए उन्हें बदलते हुए। इसका विपरीत component टीम है, जो एक module की स्वामी है और हर सुविधा का एक टुकड़ा योगदान करती है। feature टीमें गहरे एकल-घटक स्वामित्व को कहीं कम handoffs और विचार से ग्राहक तक एक छोटे पथ के बदले में देती हैं।

## अन्य नाम

क्रॉस-कंपोनेंट टीम (Cross-Component Team)। Craig Larman और Bas Vodde, जिन्होंने विचार का सबसे गहन विवेचन लिखा, feature टीमों को दीर्घजीवी, cross-functional, और cross-component के रूप में वर्णित करते हैं।

## उद्देश्य

टीमों को architecture (घटकों) के बजाय उस काम के आसपास संगठित करें जिसे ग्राहक महत्व देते हैं (सुविधाएँ), ताकि एक अकेली टीम अन्य टीमों के पीछे queue में लगे बिना एक मूल्यवान मद समाप्त कर सके।

## समस्या

एक travel booking कंपनी में पाँच component टीमें हैं: Web UI, Mobile UI, Booking API, Pricing Engine, और Payments। product “तीन किस्तों में भुगतान” माँगता है। काम पाँच कार्यों में बँटता है, प्रति टीम एक। हर टीम का अपना backlog और अपनी प्राथमिकताएँ हैं। Pricing अपना हिस्सा sprint एक में समाप्त करती है। Payments एक नियामक बदलाव में व्यस्त है और sprint तीन में कार्य उठाती है। Web UI टीम एक mocked payments response के विरुद्ध बनाती है जो ग़लत निकलता है। Mobile sprint चार में अपना हिस्सा करती है। integration दो ग़लतफ़हमियाँ सामने लाता है जिनका कोई स्वामी नहीं। सुविधा तीन महीने बाद ship होती है, हालाँकि वास्तविक काम का योग लगभग तीन सप्ताह था।

कोई धीमा नहीं था। हर टीम ने अपने घटक और अपने backlog को अनुकूलित किया। सुविधा ने अपना अधिकांश जीवन टीमों के बीच queues में प्रतीक्षा करते बिताया, और पूरी सुविधा देखने वाले एकमात्र लोग product manager और एक project manager थे जिनका पूर्णकालिक काम निर्भरताओं को ट्रैक करना बन गया। यह component टीम जाल है: संगठन की संरचना architecture को प्रतिबिंबित करती है, जैसा [कॉनवे का नियम](../कॉनवे-का-नियम/) भविष्यवाणी करता है, और इसलिए हर ग्राहक-दृश्य बदलाव को उस संरचना को पार करना पड़ता है।

## संदर्भ और प्रभावी कारक

- **ग्राहक सुविधाएँ घटकों को काटती हैं।** लगभग हर मूल्यवान बदलाव कई परतों को छूता है: UI, API, domain तर्क, storage।
- **handoffs महँगे हैं।** हर handoff प्रतीक्षा समय जोड़ता है, context खोता है, और integration जोखिम बनाता है।
- **विशेषज्ञ वास्तविक हैं।** कुछ घटकों (एक pricing engine, एक payment integration) को गहरा ज्ञान चाहिए जिसे प्राप्त करने में महीने लगते हैं।
- **कोड गुणवत्ता को देखभाल चाहिए।** जब कोई भी किसी भी घटक को बदल सकता है, तो डिज़ाइन क्षरित हो सकता है जब तक साझा मानक और प्रबंधन न हों।
- **प्राथमिकताएँ खंडित होती हैं।** component टीमों के साथ, सुविधा की प्राथमिकता पाँच backlogs का न्यूनतम है; कोई अकेले इसे तेज़ नहीं कर सकता।
- **सीखने में समय लगता है।** कई घटकों को छूने वाली टीमों को उन्हें सीखना होगा, और पहली कुछ सुविधाएँ धीमी हैं।

## समाधान

पाँच से नौ लोगों की स्थिर टीमें बनाएँ जिनके पास अधिकांश सुविधाएँ वितरित करने के लिए आवश्यक कौशल मिश्रण (front end, back end, परीक्षण, operations, design) हो। हर टीम को ध्यान केंद्रित करने के लिए एक ग्राहक-केंद्रित क्षेत्र दें, और इसे सुविधा के लिए आवश्यक कोई भी घटक बदलने दें। साझा कोड को स्वस्थ रखने वाली प्रथाओं से व्यवस्था का समर्थन करें: [सामूहिक कोड स्वामित्व](../सामूहिक-कोड-स्वामित्व/), continuous integration, साझा coding मानक, और component guardians जो gatekeep करने के बजाय coach करते हैं।

प्रतिभागी हैं:

- **Feature टीम**: एक [क्रॉस-फ़ंक्शनल टीम](../क्रॉस-फ़ंक्शनल-टीम/) जो backlog से पूरी सुविधाएँ खींचती है।
- **Requirement area** (पैमाने पर वैकल्पिक): सुविधाओं का एक ग्राहक-केंद्रित समूहन, जैसे “trip planning” या “post-booking changes”, जिस पर कुछ feature टीमें ध्यान केंद्रित करती हैं ताकि domain ज्ञान बना सकें।
- **एकल product backlog**: सुविधाओं को एक जगह प्राथमिकता दी जाती है, प्रति-घटक कार्यों में नहीं बाँटा जाता।
- **Component guardians या communities of practice**: अनुभवी developers जो एक घटक में जोखिम भरे बदलावों की समीक्षा करते हैं, दूसरों को सिखाते हैं, और इसका डिज़ाइन सुसंगत रखते हैं, एक अलग backlog के स्वामी हुए बिना।
- **साझा engineering infrastructure**: build, परीक्षण, और deployment जो पूरे codebase में काम करते हैं, अक्सर एक [प्लेटफ़ॉर्म टीम](../प्लेटफ़ॉर्म-टीम/) द्वारा आपूर्ति।

एक [स्ट्रीम-अलाइन्ड टीम](../स्ट्रीम-अलाइन्ड-टीम/) से भेद ज़्यादातर ज़ोर का है। stream-aligned टीमें, Team Topologies से, व्यावसायिक बदलाव की एक धारा से संरेखित हैं और आमतौर पर सर्विसों के एक सीमित समूह की स्वामी हैं। feature टीमें, Large-Scale Scrum (LeSS) से, एक साझा codebase में सभी घटकों में काम करने की अपनी स्वतंत्रता से परिभाषित हैं। कई संगठन बीच में कुछ पर पहुँचते हैं।

## संरचना

```mermaid
flowchart TB
    B[Single product backlog] --> T1[Feature team Red]
    B --> T2[Feature team Blue]
    T1 --> UI[Web and mobile UI]
    T1 --> API[Booking API]
    T1 --> PR[Pricing engine]
    T2 --> UI
    T2 --> API
    T2 --> PAY[Payments]
    G[Component guardians] -. review and coach .-> PR
    G -. review and coach .-> PAY
```

सुविधाएँ एक backlog से एक टीम तक बहती हैं। टीम सुविधा के लिए आवश्यक जो भी घटक बदलती है, इसलिए तीर घटकों से कार्यों के बजाय टीमों से घटकों तक फैलते हैं। guardians बिंदीदार रेखाओं से दिखाए गए हैं क्योंकि वे सलाह और समीक्षा देते हैं; वे एक अलग queue नहीं जिससे काम को गुज़रना है।

## उदाहरण

आप पहले से मौजूद डेटा से component टीमों की लागत दृश्य बना सकते हैं। नीचे का TypeScript हाल की backlog मदें लेता है (commit इतिहास से व्युत्पन्न हर एक द्वारा छुए घटकों के साथ) और, एक दिए टीम layout के लिए, गणना करता है कि हर सुविधा को कितनी टीमों से गुज़रना पड़ा। वर्तमान component-टीम layout की तुलना एक प्रस्तावित feature-टीम layout से करना उन handoffs के लिए एक ठोस संख्या देता है जिन्हें आप हटाएँगे।

```typescript
type Component = "web-ui" | "mobile-ui" | "booking-api" | "pricing-engine" | "payments";

interface BacklogItem {
  id: string;
  title: string;
  components: readonly Component[];
  requirementArea: string;
}

interface TeamLayout {
  name: string;
  // Returns the teams needed to deliver the item.
  teamsFor(item: BacklogItem): ReadonlySet<string>;
}

interface HandoffReport {
  layout: string;
  averageTeamsPerItem: number;
  itemsNeedingThreeOrMoreTeams: string[];
  handoffs: number; // sum over items of (teams - 1)
}

function analyze(items: readonly BacklogItem[], layout: TeamLayout): HandoffReport {
  let totalTeams = 0;
  let handoffs = 0;
  const heavy: string[] = [];
  for (const item of items) {
    const teams = layout.teamsFor(item);
    totalTeams += teams.size;
    handoffs += Math.max(0, teams.size - 1);
    if (teams.size >= 3) heavy.push(item.id);
  }
  return {
    layout: layout.name,
    averageTeamsPerItem: Number((totalTeams / items.length).toFixed(2)),
    itemsNeedingThreeOrMoreTeams: heavy,
    handoffs,
  };
}

const componentOwners: Record<Component, string> = {
  "web-ui": "web-team",
  "mobile-ui": "mobile-team",
  "booking-api": "booking-team",
  "pricing-engine": "pricing-team",
  payments: "payments-team",
};

const componentTeams: TeamLayout = {
  name: "component teams",
  teamsFor: (item) => new Set(item.components.map((c) => componentOwners[c])),
};

const featureTeamsByArea: Record<string, string> = {
  "trip-planning": "team-red",
  "checkout": "team-blue",
  "post-booking": "team-green",
};

const featureTeams: TeamLayout = {
  name: "feature teams",
  teamsFor: (item) => {
    const team = featureTeamsByArea[item.requirementArea];
    if (!team) throw new Error(`No team for requirement area ${item.requirementArea}`);
    return new Set([team]);
  },
};
```

इसे पिछली तिमाही की मदों पर चलाएँ:

```typescript
const lastQuarter: BacklogItem[] = [
  { id: "TRV-101", title: "Pay in three installments", requirementArea: "checkout",
    components: ["web-ui", "mobile-ui", "booking-api", "pricing-engine", "payments"] },
  { id: "TRV-117", title: "Show fare rules before booking", requirementArea: "trip-planning",
    components: ["web-ui", "mobile-ui", "pricing-engine"] },
  { id: "TRV-122", title: "Change seat after booking", requirementArea: "post-booking",
    components: ["web-ui", "booking-api"] },
  { id: "TRV-130", title: "Fix rounding in tax line", requirementArea: "checkout",
    components: ["pricing-engine"] },
];

for (const layout of [componentTeams, featureTeams]) {
  console.log(analyze(lastQuarter, layout));
}
// { layout: "component teams", averageTeamsPerItem: 2.75, itemsNeedingThreeOrMoreTeams: ["TRV-101", "TRV-117"], handoffs: 7 }
// { layout: "feature teams", averageTeamsPerItem: 1, itemsNeedingThreeOrMoreTeams: [], handoffs: 0 }
```

दूसरी पंक्ति आदर्शीकृत है; वास्तव में एक feature टीम अभी भी एक जोखिम भरे pricing बदलाव की समीक्षा के लिए एक guardian से पूछती है, और कुछ मदें requirement areas में फैलेंगी। फिर भी, उसी काम के लिए सात handoffs से मोटे तौर पर शून्य तक जाना एक table में तर्क है। प्रति मद घटक सूची आपके version control इतिहास से सस्ते में आती है, इसलिए आप किसी को पुनर्गठित करने से पहले यह विश्लेषण चला सकते हैं।

## कब उपयोग करें

- अधिकांश मूल्यवान backlog मदें तीन या अधिक घटकों को छूती हैं, और lead time पर टीमों के बीच प्रतीक्षा का प्रभुत्व है।
- कई टीमें एक साझा codebase या एक monorepo के साथ एक उत्पाद पर काम करती हैं, और आप एक एकल product backlog चाहते हैं।
- project या program managers सामान्य सुविधाओं के लिए cross-team निर्भरताओं को ट्रैक करने में अपने दिन बिताते हैं।
- integration समस्याएँ देर से खोजी जाती हैं क्योंकि कोई अकेली टीम एक सुविधा को शुरू से अंत तक काम करते नहीं देखती।
- आप Large-Scale Scrum (LeSS) जैसा एक बड़े-पैमाने का agile framework अपना रहे हैं, जो feature टीमें मानता है।

## कब उपयोग न करें

- एक घटक को दुर्लभ विशेषज्ञता चाहिए और यह शायद ही कभी बदलता है, जैसे एक codec, एक cryptography module, या एक pricing solver। इसके लिए एक छोटी विशेषज्ञ [कॉम्प्लिकेटेड-सबसिस्टम टीम](../कॉम्प्लिकेटेड-सबसिस्टम-टीम/) रखें।
- घटक अपने ग्राहकों, release चक्रों, और अनुबंधों वाले अलग उत्पाद हैं (एक आंतरिक developer platform, एक सार्वजनिक API)। उन्हें एक [प्लेटफ़ॉर्म टीम](../प्लेटफ़ॉर्म-टीम/) के स्वामित्व वाले उत्पादों के रूप में मानें।
- आपका build, परीक्षण, और deployment tooling कई टीमों के एक ही कोड को बदलने को नहीं संभाल सकता। पहले continuous integration ठीक करें, वरना feature टीमें अपना समय merge conflicts में बिताएँगी।
- विनियमन या अनुबंध एक नामित स्वामी की माँग करता है जो एक घटक के हर बदलाव को अनुमोदित करे, और वह अनुमोदन एक guardian मॉडल को सौंपा नहीं जा सकता।
- संगठन एक अकेली टीम है। feature टीमें कई टीमों के बीच एक समन्वय समस्या हल करती हैं।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| प्रति सुविधा कहीं कम handoffs और छोटा lead time | हर टीम को कई घटक सीखने होंगे; शुरू में धीमी |
| एक टीम पूरी सुविधा देखती और परखती है | guardians और मानकों के बिना घटक डिज़ाइन क्षरित हो सकता है |
| एकल product backlog प्राथमिकताओं को स्पष्ट बनाता है | गहरा विशेषज्ञ ज्ञान पतला फैलता है |
| कोड पुनर्गठित किए बिना टीमों को requirement areas के बीच स्थानांतरित किया जा सकता है | मज़बूत continuous integration और साझा tooling चाहिए |
| निर्भरता ट्रैकिंग के लिए project प्रबंधन overhead घटाता है | कई टीमों द्वारा एक ही घटक में समवर्ती बदलाव conflicts कारित करते हैं |

केंद्रीय तनाव प्रवाह और गहराई के बीच है। component टीमें अपने घटक को अंतरंग रूप से जानती हैं और इसे साफ़ रखती हैं, लेकिन हर सुविधा उनकी queue में प्रतीक्षा करती है। feature टीमें सुविधाएँ जल्दी वितरित करती हैं, लेकिन कोई पूरे दिन एक अकेले घटक में नहीं रहता, इसलिए इसका डिज़ाइन एक अकेले स्वामी की देखभाल के बजाय साझा प्रथाओं पर निर्भर करता है। Larman और Vodde का उत्तर communities of practice और guardians के ज़रिए गहराई रखना है, और प्रवाह के बदले में एक सीखने की अवधि स्वीकार करना है। अगर आप उस सीखने और उन प्रथाओं में निवेश नहीं कर सकते, तो एक संकर (feature टीमें साथ में कुछ विशेषज्ञ टीमें) रुकने की एक उचित जगह है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **org chart से नहीं, backlog से शुरू करें।** पुनर्गठन से पहले backlog मदों को ग्राहक-केंद्रित सुविधाओं के रूप में फिर से लिखें। backlog में component कार्य टीमों को component सोच में वापस खींचते हैं।
- **पैमाने पर requirement areas उपयोग करें।** लगभग आठ से अधिक टीमों के साथ, सुविधाओं को ग्राहक-केंद्रित क्षेत्रों में समूहित करें ताकि हर टीम सब कुछ छूने के बजाय domain ज्ञान बना सके।
- **guardians को शिक्षक बनाएँ।** एक guardian जोखिम भरे बदलावों की समीक्षा करता है और अपरिचित कोड पर टीमों के साथ जोड़ी बनाता है। अगर guardian एक अनिवार्य अनुमोदन queue बन जाता है, तो आपने एक component टीम फिर से बना दी है।
- **continuous integration में निवेश करें।** साझा कोड बदलने वाली कई टीमें केवल तब सुरक्षित हैं जब हर कोई trunk में बार-बार integrate करे और build तेज़ हो। [कंटीन्यूअस इंटीग्रेशन](../कंटीन्यूअस-इंटीग्रेशन/) और [ट्रंक-आधारित डेवलपमेंट](../ट्रंक-आधारित-डेवलपमेंट/) देखें।
- **ज्ञान जानबूझकर फैलाएँ।** component सीमाओं के पार [पेयर प्रोग्रामिंग](../पेयर-प्रोग्रामिंग/) और [मॉब प्रोग्रामिंग](../मॉब-प्रोग्रामिंग/) सीखने की वक्र को छोटा करते हैं।
- **टीमों को स्थिर रखें।** feature टीमें दीर्घजीवी हैं। प्रति सुविधा एक नई टीम बनाना एक project टीम है, जो हर बार सीखना खोती है।
- **lead time मापें।** पहले और बाद में प्रति सुविधा “शुरू” से “production में” तक का समय ट्रैक करें। वह संख्या, न कि हर टीम द्वारा छुए घटकों की संख्या, आपको बताती है कि बदलाव ने काम किया या नहीं।

## ज्ञात उपयोग

- लार्ज-स्केल स्क्रम (LeSS) feature टीमों को एक मुख्य संरचनात्मक नियम मानता है और less.works पर अपना मार्गदर्शन प्रलेखित करता है।
- लारमन और वोड्डे ने अपना मार्गदर्शन बड़े product समूहों को coach करने से लिया, जिसमें telecom product विकास शामिल है, और उनकी पुस्तकों में उन अपनावों की केस सामग्री शामिल है।
- स्पॉटिफ़ाई के squads, जैसा 2012 में वर्णित, एक सुविधा क्षेत्र के लिए शुरू से अंत तक ज़िम्मेदारी वाली छोटी टीमें थे, आत्मा में feature टीमों के निकट।
- माइक कोहन की *Succeeding with Agile* feature और component टीमों के बीच चयन पर चर्चा करती है और feature टीमों का पक्ष लेने की अनुशंसा करती है।

## संबंधित पैटर्न

- [क्रॉस-फ़ंक्शनल टीम](../क्रॉस-फ़ंक्शनल-टीम/): कौशल मिश्रण जो एक feature टीम को चाहिए।
- [टू-पिज़्ज़ा टीम](../टू-पिज़्ज़ा-टीम/): आकार बाधा जिसका feature टीमें आमतौर पर सम्मान करती हैं।
- [स्ट्रीम-अलाइन्ड टीम](../स्ट्रीम-अलाइन्ड-टीम/): Team Topologies समकक्ष, बदलाव के एक प्रवाह से संरेखित और आमतौर पर सर्विसों के एक सीमित समूह की स्वामी।
- [कॉम्प्लिकेटेड-सबसिस्टम टीम](../कॉम्प्लिकेटेड-सबसिस्टम-टीम/): दुर्लभ विशेषज्ञता चाहने वाले घटकों के लिए जानबूझकर अपवाद।
- [सामूहिक कोड स्वामित्व](../सामूहिक-कोड-स्वामित्व/): कोड प्रथा जो cross-component काम को सुरक्षित बनाती है।
- [कॉनवे का नियम](../कॉनवे-का-नियम/): समझाता है कि component टीमें component-आकार का वितरण क्यों उत्पन्न करती हैं।
- [प्लेटफ़ॉर्म टीम](../प्लेटफ़ॉर्म-टीम/): साझा infrastructure प्रदान करती है ताकि feature टीमें सुविधाओं पर केंद्रित रह सकें।
- [वर्टिकल स्लाइस आर्किटेक्चर](../वर्टिकल-स्लाइस-आर्किटेक्चर/): एक architecture जो कोड को सुविधाओं के आसपास संगठित करके feature टीमों के काम करने के तरीके से मेल खाता है।

## संदर्भ और आगे पढ़ने के लिए

- Craig Larman और Bas Vodde, *Scaling Lean & Agile Development: Thinking and Organizational Tools for Large-Scale Scrum*, Addison-Wesley, 2008। feature टीमों पर अध्याय प्रामाणिक विवेचन है।
- Craig Larman और Bas Vodde, *Practices for Scaling Lean & Agile Development: Large, Multisite, and Offshore Product Development with Large-Scale Scrum*, Addison-Wesley, 2010।
- LeSS Company, “Feature Teams”, less.works। <https://less.works/less/structure/feature-teams>
- Mike Cohn, *Succeeding with Agile: Software Development Using Scrum*, Addison-Wesley, 2009।
- Matthew Skelton और Manuel Pais, *Team Topologies: Organizing Business and Technology Teams for Fast Flow*, IT Revolution, 2019। <https://teamtopologies.com/book>
- Henrik Kniberg और Anders Ivarsson, “Scaling Agile @ Spotify with Tribes, Squads, Chapters and Guilds”, 2012।
- Melvin E. Conway, “How Do Committees Invent?”, *Datamation*, 1968। <https://en.wikipedia.org/wiki/Conway%27s_law>
- Wikipedia, “Large-Scale Scrum”। <https://en.wikipedia.org/wiki/Large-Scale_Scrum>
