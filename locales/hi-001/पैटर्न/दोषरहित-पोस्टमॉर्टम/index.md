---
title: दोषरहित पोस्टमॉर्टम
slug: दोषरहित-पोस्टमॉर्टम
category: devops
kind: pattern
summary: एक incident के बाद, लिखें कि क्या हुआ और यह उस समय क्यों समझ में आया, किसे दोष देना है इसके बजाय सिस्टमों और परिस्थितियों पर ध्यान केंद्रित करते हुए, और सबकों को ट्रैक की गई कार्रवाइयों में बदलें।
aliases:
  - ब्लेमलेस पोस्टमॉर्टम
  - दोषरहित पश्च-समीक्षा
  - दोषरहित घटना-पश्चात समीक्षा
  - घटना-पश्चात समीक्षा
  - सीखने की समीक्षा
  - Blameless Postmortem
  - Blameless Post-Incident Review
  - Post-Incident Review
  - Learning Review
tags:
  - incident-management
  - site-reliability-engineering
  - culture
  - learning
related:
  - इंसिडेंट-कमांड
  - गेम-डे
  - रनबुक
  - एरर-बजट
  - सर्विस-लेवल-ऑब्जेक्टिव
  - रेट्रोस्पेक्टिव
  - हीरो-डेवलपर
---
# दोषरहित पोस्टमॉर्टम

## सारांश

एक blameless postmortem एक incident की एक लिखित समीक्षा है जो समझाती है कि क्या हुआ, हर क्षण लोग क्या जानते थे और क्या किया, और सिस्टम की किन परिस्थितियों ने विफलता होने दी। यह मानती है कि हर किसी ने जो वे देख सकते थे उसके आधार पर उचित रूप से कार्य किया, ताकि लोग दंड के डर के बिना पूरी कहानी बता सकें। परिणाम incident का एक साझा विवरण है साथ ही स्वामित्व वाली, ट्रैक की गई कार्रवाइयों की एक छोटी सूची जो अगले incident को कम संभावित या कम हानिकारक बनाती है।

## अन्य नाम

दोषरहित घटना-पश्चात समीक्षा (Blameless Post-Incident Review), घटना-पश्चात समीक्षा (Post-Incident Review, PIR), सीखने की समीक्षा (Learning Review), Incident Retrospective। कुछ संगठन “postmortem” शब्द से बचते हैं क्योंकि कोई मरा नहीं; प्रथा वही है।

## उद्देश्य

हर विफलता से जितना संभव हो उतना सीखें, इसके सबसे निकट के लोगों के लिए यह साझा करना सुरक्षित बनाकर कि उन्होंने ठीक क्या देखा, सोचा, और किया, फिर उस समझ को व्यक्तियों के लिए फटकार के बजाय सिस्टम में बदलावों में परिवर्तित करें।

## समस्या

मंगलवार को 14:05 बजे, एक engineer एक database migration चलाते हैं जो `orders` table में एक index जोड़ता है। migration उपकरण इसे “concurrently” विकल्प के बिना चलाता है, table ग्यारह मिनट के लिए lock होती है, और हर ग्राहक के लिए checkout विफल होता है। राजस्व खोता है, social media नोटिस करता है, और एक कार्यकारी पूछते हैं “यह किसने किया?”

स्पष्ट उत्तर वह engineer है जिसने migration चलाया। आप report में “मानवीय त्रुटि” लिख सकते हैं, उन्हें अधिक सावधान रहने को कह सकते हैं, और आगे बढ़ सकते हैं। लेकिन ध्यान दें कि यह क्या अछूता छोड़ता है: migration उपकरण जो default रूप से एक locking index build करता है, code review जिसने इसे नहीं पकड़ा, सौ पंक्तियों वाला staging database जहाँ lock में milliseconds लगे, lock प्रतीक्षा समय पर लापता alert, और deploy pipeline जिसने चरम traffic के दौरान schema बदलाव चलाए। अगले engineer, उतने ही सावधान, उसी जाल में फँसेंगे।

इससे बुरा, देखने वाला हर कोई एक ऐसा सबक सीखता है जो आपका इरादा नहीं था: जब कुछ टूटे, चुप रहें। अगली बार जब कोई नोटिस करे कि उन्होंने कुछ अजीब deploy किया, वे incident channel में ऐसा कहने में हिचकिचाएँगे, और outage लंबा चलेगा। समय के साथ, संगठन को अपनी विफलताओं के बारे में ठीक तब कम जानकारी मिलती है जब इसे अधिक चाहिए। यही मूल समस्या है जिसे पैटर्न संबोधित करता है: दोष जवाबदेही जैसा लगता है, फिर भी यह उस सूचना प्रवाह को नष्ट करता है जिस पर वास्तविक जवाबदेही निर्भर है।

## संदर्भ और प्रभावी कारक

- **जटिल सिस्टम जटिल तरीकों से विफल होते हैं।** अधिकांश महत्वपूर्ण incidents के कई योगदान कारक होते हैं जो एक पंक्ति में आए, जैसे [Swiss cheese model](https://en.wikipedia.org/wiki/Swiss_cheese_model) में। एक अकेला “मूल कारण” आमतौर पर एक सरलीकरण है।
- **[Hindsight bias](https://en.wikipedia.org/wiki/Hindsight_bias) शक्तिशाली है।** घटना के बाद, सही कार्रवाई स्पष्ट दिखती है। उस समय, आंशिक जानकारी और चलते alerts के साथ, यह नहीं थी।
- **लोग वह छिपाते हैं जिसके लिए दंड मिलता है।** अगर एक ग़लती स्वीकार करने से आपका bonus जाता है, तो आप कम ग़लतियाँ स्वीकार करेंगे।
- **जवाबदेही अभी भी मायने रखती है।** ग्राहक, नियामक, और नेता जानना चाहते हैं कि कोई सुधार का स्वामी है। दोषरहितता का मतलब यह नहीं हो सकता कि कोई किसी चीज़ के लिए ज़िम्मेदार नहीं।
- **लिखने में समय लगता है।** एक गहन समीक्षा सुविधा काम से प्रतिस्पर्धा करती है, और दबाव में टीमें इसे छोड़ देती हैं।
- **कार्रवाई मदें सड़ती हैं।** एक समीक्षा जो बीस अस्पष्ट कार्रवाई मदें उत्पन्न करती है, उनमें से कोई ट्रैक नहीं, कुछ नहीं बदलती और लोगों को सिखाती है कि समीक्षाएँ दिखावा हैं।

## समाधान

हर महत्वपूर्ण incident को सिस्टम के बारे में सीखने के अवसर के रूप में मानें, और स्पष्ट दोषरहित आधार नियमों के तहत एक संरचित, लिखित समीक्षा चलाएँ। विचार विमानन और स्वास्थ्य सेवा जैसे सुरक्षा-महत्वपूर्ण क्षेत्रों से आता है, जहाँ एक [just culture](https://en.wikipedia.org/wiki/Just_culture) ईमानदार ग़लतियों को, जिन्हें सिस्टम के बारे में संकेत माना जाता है, लापरवाह या दुर्भावनापूर्ण व्यवहार से अलग करती है, जो दुर्लभ है और अलग से संभाला जाता है। John Allspaw की 2012 की Etsy post ने इस विचार को web operations में लाया, और गूगल की *Site Reliability Engineering* पुस्तक ने इसे मानक प्रथा बनाया।

मुख्य कदम हैं:

1. **स्पष्ट मानदंडों पर ट्रिगर करें।** पहले से तय करें कि किसके लिए समीक्षा आवश्यक है: एक सीमा से ऊपर उपयोगकर्ता-दृश्य downtime, डेटा हानि, on-call engineer को एक page जिसमें हस्तक्षेप चाहिए था, एक बड़ा [एरर बजट](../एरर-बजट/) burn, या कोई भी incident जिसकी समीक्षा कोई माँगे।
2. **पहले समयरेखा बनाएँ।** किसी के राय देने से पहले chat logs, alerts, deploy इतिहास, और dashboards से घटनाओं का पुनर्निर्माण करें। दर्ज करें कि हर व्यक्ति हर क्षण क्या जानता था।
3. **“कैसे” और “क्या” पूछें, “कौन” और “आपने क्यों नहीं” नहीं।** “14:05 बजे migration चलाना किस कारण सुरक्षित दिखा?” जानकारी देता है। “आपने जाँच क्यों नहीं की?” रक्षात्मकता देता है।
4. **योगदान कारकों की पहचान करें, बहुवचन।** tooling, defaults, निगरानी, दस्तावेज़ीकरण, स्टाफ़िंग, और प्रोत्साहनों को देखें। “मानवीय त्रुटि” को उन परिस्थितियों से बदलें जिन्होंने त्रुटि को आसान और इसके प्रभाव को बड़ा बनाया।
5. **स्वामित्व वाली कार्रवाइयों की एक छोटी संख्या पर सहमत हों।** हर कार्रवाई का एक स्वामी, एक प्राथमिकता, और एक नियत तिथि होती है, और यह product काम वाले उसी tracker में रहती है।
6. **समीक्षा और प्रकाशन करें।** एक वरिष्ठ समीक्षक गहराई और गुणवत्ता जाँचता है, फिर दस्तावेज़ व्यापक रूप से साझा किया जाता है। अन्य टीमों के postmortems पढ़ना सीखने के सबसे सस्ते तरीकों में से एक है।

प्रतिभागी हैं:

- **लेखक**: आमतौर पर incident में शामिल कोई व्यक्ति, अक्सर [इंसिडेंट कमांड](../इंसिडेंट-कमांड/) से incident commander, जो दस्तावेज़ का मसौदा बनाता है।
- **सुविधाकर्ता**: समीक्षा बैठक चलाता है, दोषरहित भाषा लागू करता है, और चर्चा को सिस्टमों पर रखता है।
- **Responders और हितधारक**: समयरेखा का अपना दृश्य योगदान करते हैं और मसौदे की समीक्षा करते हैं।
- **कार्रवाई स्वामी**: हर अनुवर्ती मद की ज़िम्मेदारी लेते हैं।
- **समीक्षक या अनुमोदक**: पुष्टि करता है कि विश्लेषण ठोस है और कार्रवाइयाँ योगदान कारकों को संबोधित करती हैं।

## संरचना

```mermaid
flowchart LR
    A[Incident resolved] --> B{Meets review criteria?}
    B -- no --> Z[Note in incident log]
    B -- yes --> C[Draft timeline from logs, chat, alerts]
    C --> D[Review meeting with blameless ground rules]
    D --> E[Contributing factors]
    E --> F[Owned, prioritized actions]
    F --> G[Approval and publication]
    G --> H[Actions tracked to completion]
    H --> I[Trends across postmortems]
```

एक incident समाप्त होता है और टीम इसे समीक्षा मानदंडों के विरुद्ध जाँचती है। अगर यह योग्य है, तो लेखक बैठक से पहले वस्तुनिष्ठ स्रोतों से एक समयरेखा का मसौदा बनाता है, ताकि चर्चा तथ्यों से शुरू हो। बैठक भरती है कि लोग क्या जानते थे और उनकी कार्रवाइयाँ क्यों समझ में आईं, फिर योगदान कारक और कार्रवाइयों की एक छोटी सूची निकालती है। अनुमोदन के बाद, दस्तावेज़ प्रकाशित होता है, कार्रवाइयाँ किसी भी अन्य काम की तरह ट्रैक होती हैं, और समय-समय पर कोई आवर्ती विषयों को पहचानने के लिए कई postmortems में पढ़ता है।

## उदाहरण

यहाँ उपयोगी software छोटा है: एक संरचित postmortem record, एक जाँच जो प्रकाशन से पहले दोष-आकार की भाषा और ट्रैक न की गई कार्रवाइयों को अस्वीकार करती है, और अतिदेय कार्रवाइयों पर एक report। यह TypeScript उस tooling को एक ऐसी टीम के लिए मॉडल करता है जो postmortems को अपने incident tracker के साथ डेटा के रूप में संग्रहीत करती है।

```typescript
type Severity = "SEV1" | "SEV2" | "SEV3";

interface TimelineEntry {
  at: Date;
  actor: string; // a role, such as "on-call engineer", not a name
  event: string;
  knownAtTheTime?: string;
}

interface ActionItem {
  id: string;
  description: string;
  owner: string;
  kind: "prevent" | "detect" | "mitigate" | "process";
  priority: "P0" | "P1" | "P2";
  dueDate: Date;
  trackerUrl: string;
  done: boolean;
}

interface Postmortem {
  incidentId: string;
  title: string;
  severity: Severity;
  startedAt: Date;
  resolvedAt: Date;
  customerImpact: string;
  timeline: TimelineEntry[];
  contributingFactors: string[];
  whatWentWell: string[];
  actions: ActionItem[];
}

const BLAME_PHRASES: RegExp[] = [
  /human error/i,
  /should have known/i,
  /careless(ly|ness)?/i,
  /failed to/i,
  /why didn'?t (he|she|they|you)/i,
];

export interface ReviewFinding {
  field: string;
  message: string;
}

export function reviewDraft(pm: Postmortem, now = new Date()): ReviewFinding[] {
  const findings: ReviewFinding[] = [];
  const prose: [string, string][] = [
    ["customerImpact", pm.customerImpact],
    ...pm.contributingFactors.map((f, i): [string, string] => [`contributingFactors[${i}]`, f]),
    ...pm.timeline.map((t, i): [string, string] => [`timeline[${i}]`, t.event]),
  ];

  for (const [field, text] of prose) {
    for (const phrase of BLAME_PHRASES) {
      if (phrase.test(text)) {
        findings.push({ field, message: `Rephrase "${text.match(phrase)?.[0]}" as a condition in the system.` });
      }
    }
  }

  if (pm.timeline.length < 3) {
    findings.push({ field: "timeline", message: "Timeline is too thin to support the analysis." });
  }
  if (pm.contributingFactors.length < 2) {
    findings.push({ field: "contributingFactors", message: "Look for more than one contributing factor." });
  }
  if (pm.actions.length === 0) {
    findings.push({ field: "actions", message: "A postmortem with no actions needs an explicit justification." });
  }
  if (pm.actions.length > 8) {
    findings.push({ field: "actions", message: "Too many actions; keep the ones you will actually do." });
  }
  for (const a of pm.actions) {
    if (!a.owner.trim()) findings.push({ field: `actions.${a.id}`, message: "Every action needs one owner." });
    if (!a.trackerUrl.startsWith("https://")) {
      findings.push({ field: `actions.${a.id}`, message: "Link the action to the work tracker." });
    }
    if (a.dueDate <= now) findings.push({ field: `actions.${a.id}`, message: "Due date is already in the past." });
  }
  return findings;
}

export function overdueActions(all: Postmortem[], now = new Date()): Array<ActionItem & { incidentId: string }> {
  return all
    .flatMap((pm) => pm.actions.map((a) => ({ ...a, incidentId: pm.incidentId })))
    .filter((a) => !a.done && a.dueDate < now)
    .sort((a, b) => a.priority.localeCompare(b.priority) || a.dueDate.getTime() - b.dueDate.getTime());
}

// Usage
const draft: Postmortem = {
  incidentId: "INC-2291",
  title: "Checkout unavailable for 11 minutes during index migration",
  severity: "SEV1",
  startedAt: new Date("2026-03-10T14:05:00Z"),
  resolvedAt: new Date("2026-03-10T14:16:00Z"),
  customerImpact: "All checkout attempts failed with HTTP 503 for 11 minutes.",
  timeline: [
    { at: new Date("2026-03-10T14:05:00Z"), actor: "deploy pipeline", event: "Migration 0142 started on orders table." },
    {
      at: new Date("2026-03-10T14:07:00Z"),
      actor: "on-call engineer",
      event: "Paged for checkout error rate above 5%.",
      knownAtTheTime: "Dashboards showed database CPU normal; lock waits were not graphed.",
    },
    { at: new Date("2026-03-10T14:16:00Z"), actor: "database", event: "Index build finished and the lock released." },
  ],
  contributingFactors: [
    "Migration tool builds indexes with a table lock unless told otherwise.",
    "Staging data is too small for lock duration to show up.",
    "No alert or dashboard for lock wait time.",
    "Schema migrations run automatically during peak hours.",
  ],
  whatWentWell: ["Page fired within two minutes.", "Status page updated within five minutes."],
  actions: [
    {
      id: "A1",
      description: "Make non-locking index builds the default in the migration linter.",
      owner: "platform-team",
      kind: "prevent",
      priority: "P0",
      dueDate: new Date("2026-03-24T00:00:00Z"),
      trackerUrl: "https://tracker.example.com/PLAT-881",
      done: false,
    },
    {
      id: "A2",
      description: "Graph and alert on lock wait time for the orders database.",
      owner: "data-platform",
      kind: "detect",
      priority: "P1",
      dueDate: new Date("2026-03-31T00:00:00Z"),
      trackerUrl: "https://tracker.example.com/DATA-412",
      done: false,
    },
  ],
};

const findings = reviewDraft(draft, new Date("2026-03-11T09:00:00Z"));
console.log(findings.length === 0 ? "Ready for review" : findings);
```

ध्यान दें कि कोड क्या encode करता है। समयरेखा नाम नहीं, भूमिकाएँ उपयोग करती है, और इसमें उस समय क्या ज्ञात था इसके लिए एक field है, जो लेखकों को स्थिति का अंदर से वर्णन करने के लिए प्रेरित करता है। linter लेखकों को “मानवीय त्रुटि” और “विफल रहे” से परिस्थितियों की ओर धकेलता है। कार्रवाई जाँचें एक स्वामी और एक tracker link लागू करती हैं, क्योंकि ट्रैक न की गई कार्रवाइयाँ postmortems के कुछ भी बदलने में विफल होने का सबसे सामान्य तरीका हैं। एक उपकरण एक संस्कृति को दोषरहित नहीं बना सकता, लेकिन यह दोषरहित प्रारूप को आसान रास्ता बना सकता है।

## कब उपयोग करें

- उपयोगकर्ता-दृश्य प्रभाव, डेटा हानि, या एक सुरक्षा जोखिम वाले किसी भी incident के बाद।
- एक बाल-बाल बचाव के बाद जो गंभीर होता, जैसे rollout से सेकंड पहले संयोग से पकड़ा एक ख़राब config।
- जब एक incident ने एक [सर्विस लेवल ऑब्जेक्टिव](../सर्विस-लेवल-ऑब्जेक्टिव/) के error budget का एक बड़ा हिस्सा खाया।
- जब एक ही प्रकार का incident एक से अधिक बार हुआ है और आप पैटर्न समझना चाहते हैं।
- एक [गेम डे](../गेम-डे/) के बाद जिसने आश्चर्यजनक व्यवहार प्रकट किया, सबक पकड़ने के लिए उसी प्रारूप का उपयोग करते हुए।

## कब उपयोग न करें

- तुच्छ, अच्छी तरह समझे alerts के लिए जिन्हें एक [रनबुक](../रनबुक/) पहले से संभालती है; प्रति alert एक दस्तावेज़ लिखने के बजाय उन्हें log करें और प्रवृत्तियाँ देखें।
- जब जानबूझकर तोड़फोड़ या दुर्भावनापूर्ण व्यवहार का सबूत हो; वह अलग नियमों वाली एक सुरक्षा या HR जाँच है, और इसे दोषरहित कहना बेईमानी होगी।
- एक प्रदर्शन समीक्षा विकल्प के रूप में। अगर managers लोगों को ग्रेड देने के लिए postmortems पढ़ते हैं, तो प्रारूप पहले से टूटा है।
- जब नेतृत्व दोषरहित वादे का सम्मान नहीं करेगा। एक नकली दोषरहित प्रक्रिया किसी के न होने से बदतर है, क्योंकि यह लोगों को सिखाती है कि स्पष्टवादिता एक जाल है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| लोग साझा करते हैं कि वास्तव में क्या हुआ, इसलिए विश्लेषण अधिक सटीक है। | हर incident के बाद responders और समीक्षकों से वास्तविक समय लेता है। |
| सुधार सिस्टमों और defaults को लक्षित करते हैं, जो सबकी रक्षा करता है, केवल शामिल व्यक्ति की नहीं। | अस्पष्ट रूप से “सिस्टम” को दोष देने में भटक सकता है, बिना ठोस कार्रवाई के। |
| टीमों में विफलता ज्ञान की एक खोज योग्य library बनाता है। | निरंतर नेतृत्व समर्थन चाहिए; एक सार्वजनिक फटकार वर्षों के भरोसे को मिटा देती है। |
| डर घटाता है, जो भविष्य के incidents को छोटा करता है क्योंकि लोग जल्दी बोलते हैं। | कार्रवाई मदें roadmap काम से प्रतिस्पर्धा करती हैं और ट्रैकिंग के बिना अक्सर बासी हो जाती हैं। |
| साझा दस्तावेज़ उस टीम से आगे सबक फैलाते हैं जिसका incident था। | जटिल incidents के बारे में अच्छा लिखना एक कौशल है जिसकी कई engineers में शुरू में कमी होती है। |

केंद्रीय तनाव जवाबदेही और स्पष्टवादिता के बीच है। संगठनों को दिखाना है कि कोई परिणाम का स्वामी है, और ऐसा करने का सहज तरीका एक दोषी का नाम लेना है। दोषरहित दृष्टिकोण जवाबदेही को “किसने इसे कारित किया” से “इसे बेहतर बनाने का स्वामी कौन है” पर, और व्यक्तियों से सिस्टम पर ले जाता है। यह केवल तब काम करता है जब नेता अपनी ग़लतियाँ रिपोर्ट करने वाले लोगों की दृश्य रूप से रक्षा करें। दस्तावेज़ प्रारूप आसान हिस्सा है; इसके पीछे का भरोसा वह है जो आप वास्तव में बना रहे हैं।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **इसे जल्दी लिखें।** कुछ दिनों में मसौदा बनाएँ, जब chat इतिहास और यादें ताज़ा हों। incident बंद होने पर समीक्षा बैठक निर्धारित करें।
- **एक template उपयोग करें।** एक सुसंगत आकार (सारांश, प्रभाव, समयरेखा, योगदान कारक, क्या अच्छा रहा, कहाँ भाग्यशाली रहे, कार्रवाइयाँ) postmortems को लिखने में तेज़ और तुलना करने में आसान बनाता है।
- **“कहाँ हम भाग्यशाली रहे” शामिल करें।** नुकसान को सीमित करने वाला भाग्य एक छिपा योगदान कारक है; यह अगली बार नहीं होगा।
- **[five whys](https://en.wikipedia.org/wiki/Five_whys) के साथ सावधान रहें।** बार-बार “क्यों” पूछना मदद कर सकता है, लेकिन एक अकेली श्रृंखला एक व्यक्ति पर समाप्त होने की प्रवृत्ति रखती है। कई श्रृंखलाओं में शाखा बनाएँ, और “कैसे” प्रश्न पसंद करें।
- **[root cause analysis](https://en.wikipedia.org/wiki/Root_cause_analysis) को सीखने से अलग करें।** कई अभ्यासकर्ता अब “मूल कारण” वाक्यांश से बचते हैं क्योंकि यह एक कारण निहित करता है। “योगदान कारक” अधिक ईमानदार है।
- **कार्रवाइयों को product काम की तरह ट्रैक करें।** उन्हें प्राथमिकताओं के साथ मुख्य tracker में रखें। एक नियमित operations बैठक में अतिदेय postmortem कार्रवाइयों की समीक्षा करें।
- **postmortems में पढ़ें।** तिमाही में, config बदलाव, certificate समाप्ति, या लापता alerts जैसे विषयों की तलाश करें। वहीं से सबसे बड़े निवेश आते हैं।
- **अच्छे postmortems का जश्न मनाएँ।** कुछ टीमें एक “महीने का postmortem” प्रदर्शित करती हैं। स्पष्टवादिता को पुरस्कृत करना ही संस्कृति फैलने का तरीका है।

## ज्ञात उपयोग

- एट्सी ने 2012 में John Allspaw का “Blameless PostMortems and a Just Culture” प्रकाशित किया और इसके आसपास अपनी operations संस्कृति बनाई।
- गूगल की SRE प्रथा परिभाषित मानदंडों को पूरा करने वाले incidents के लिए postmortems माँगती है और *Site Reliability Engineering* के अध्याय 15 में प्रक्रिया का वर्णन करती है।
- पेजरड्यूटी अपनी आंतरिक postmortem प्रक्रिया और templates को एक खुले मार्गदर्शक के रूप में प्रकाशित करता है।
- एटलासियन की Incident Management Handbook बड़े incidents के बाद दोषरहित postmortems को एक आवश्यक चरण के रूप में वर्णित करती है।
- कई कंपनियाँ बड़े outages के लिए सार्वजनिक, दोषरहित incident reports प्रकाशित करती हैं, एक प्रथा जो ग्राहक भरोसा भी बनाती है।

## संबंधित पैटर्न

- [इंसिडेंट कमांड](../इंसिडेंट-कमांड/): incident के दौरान प्रतिक्रिया का समन्वय करता है; postmortem बाद में इससे सीखता है।
- [गेम डे](../गेम-डे/): जानबूझकर विफलताओं का पूर्वाभ्यास करता है; इसके निष्कर्ष उसी दोषरहित तरीके से लिखे जाते हैं।
- [रनबुक](../रनबुक/): एक postmortem का एक सामान्य परिणाम एक नई या सुधारी runbook है।
- [एरर बजट](../एरर-बजट/): budget burn एक समीक्षा का एक सामान्य ट्रिगर और इसकी कार्रवाइयों को प्राथमिकता देने का एक तरीका है।
- [सर्विस लेवल ऑब्जेक्टिव](../सर्विस-लेवल-ऑब्जेक्टिव/): समीक्षा मानदंडों के लिए परिभाषित करता है कि “उपयोगकर्ता-दृश्य प्रभाव” का क्या मतलब है।
- [रेट्रोस्पेक्टिव](../रेट्रोस्पेक्टिव/): टीम-प्रक्रिया चचेरा भाई; एक retrospective समीक्षा करता है कि एक टीम ने एक पुनरावृत्ति में कैसे काम किया, एक postmortem एक incident की गहराई से समीक्षा करता है।
- [हीरो डेवलपर](../हीरो-डेवलपर/): वह anti-pattern जिसे दोष संस्कृतियाँ प्रोत्साहित करती हैं, जहाँ एक व्यक्ति चुपचाप सब कुछ patch करता है और सिस्टम कभी नहीं सुधरता।

## संदर्भ और आगे पढ़ने के लिए

- John Allspaw, “Blameless PostMortems and a Just Culture”, Etsy Code as Craft, 2012। <https://www.etsy.com/codeascraft/blameless-postmortems>
- Betsy Beyer, Chris Jones, Jennifer Petoff, और Niall Richard Murphy (संपादक), *Site Reliability Engineering*, O'Reilly, 2016, अध्याय 15, “Postmortem Culture: Learning from Failure”। <https://sre.google/sre-book/postmortem-culture/>
- Betsy Beyer, Niall Richard Murphy, David K. Rensin, Kent Kawahara, और Stephen Thorne (संपादक), *The Site Reliability Workbook*, O'Reilly, 2018, अध्याय 10, “Postmortem Culture: Learning from Failure”। <https://sre.google/workbook/postmortem-culture/>
- Sidney Dekker, *The Field Guide to Understanding 'Human Error'*, तीसरा संस्करण, CRC Press, 2014। <https://www.routledge.com/The-Field-Guide-to-Understanding-Human-Error/Dekker/p/book/9781472439055>
- PagerDuty, “Postmortem Best Practices” (PagerDuty Postmortem दस्तावेज़ीकरण)। <https://docs.pagerduty.com/ops-guides/postmortem-best-practices>
- Atlassian, “Blameless postmortems”, Incident Management मार्गदर्शिकाएँ। <https://www.atlassian.com/incident-management/postmortem/blameless>
- Jesse Robbins, Kripa Krishnan, John Allspaw, और Tom Limoncelli, “Resilience Engineering: Learning to Embrace Failure”, ACM Queue, खंड 10, अंक 9, 2012। <https://queue.acm.org/detail.cfm?id=2371297>
- Wikipedia, “Just culture”। <https://en.wikipedia.org/wiki/Just_culture>
- Wikipedia, “Postmortem documentation”। <https://en.wikipedia.org/wiki/Postmortem_documentation>
