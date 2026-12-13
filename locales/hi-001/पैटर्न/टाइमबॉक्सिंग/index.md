---
title: टाइमबॉक्सिंग
slug: टाइमबॉक्सिंग
category: organizational
kind: pattern
summary: एक गतिविधि के लिए अनुमत समय पहले से तय करें, इसे कभी न बढ़ाएँ, और जो किया जाता है उसके दायरे को फ़िट होने के लिए लचीला होने दें।
aliases:
  - टाइमबॉक्सिंग
  - समय-सीमा निर्धारण
  - टाइमबॉक्स
  - निश्चित समय परिवर्तनीय दायरा
  - Timeboxing
  - Timebox
  - Time-boxing
  - Fixed Time
  - Variable Scope
tags:
  - agile
  - scrum
  - planning
  - scope-management
related:
  - स्पाइक
  - वर्क-इन-प्रोग्रेस-सीमा
  - डेफ़िनिशन-ऑफ़-डन
  - टिकाऊ-गति
  - रेट्रोस्पेक्टिव
  - डेली-स्टैंड-अप
  - डेथ-मार्च
  - टाइमआउट
---
# टाइमबॉक्सिंग

## सारांश

timeboxing एक गतिविधि को एक निश्चित, अधिकतम समय आवंटित करती है और उस सीमा को अचल मानती है। जब समय समाप्त होता है, गतिविधि रुकती है, और जो भी समाप्त है वही आपको मिलता है; अधूरा काम फिर से प्राथमिकता देने के लिए वापस जाता है। समय तय करके और दायरे को बदलने देकर, टीमें खुले-अंत वाले काम को निर्णयों और वितरणों की एक स्थिर लय में बदलती हैं।

## अन्य नाम

टाइमबॉक्स (Timebox), समय-सीमा निर्धारण (time-boxing), निश्चित समय और परिवर्तनीय दायरा (fixed time and variable scope)। Barry Boehm और Richard Turner योजना दृष्टिकोण को “schedule as independent variable” (SAIV) कहते हैं। व्यक्तिगत पैमाने पर, [Pomodoro Technique](https://en.wikipedia.org/wiki/Pomodoro_Technique) timeboxing का एक रूप है।

## उद्देश्य

एक गतिविधि की लागत सीमित करें, जो सबसे अधिक मायने रखता है उसकी शुरुआती प्राथमिकता मजबूर करें, और एक नियमित बिंदु बनाएँ जिस पर टीम परिणामों का निरीक्षण करती है और तय करती है कि आगे क्या करना है, काम को अनिश्चित काल तक फैलने देने के बजाय।

## समस्या

एक टीम एक e-commerce site के लिए एक नया returns प्रवाह बना रही है। योजना बारह सुविधाएँ सूचीबद्ध करती है। किसी ने तारीख़ तय नहीं की, केवल एक लक्ष्य: “जब यह तैयार हो”। तीन महीने में, नौ सुविधाएँ “ज़्यादातर done” हैं, कोई ship नहीं हुई, और हर सप्ताह एक नया किनारा मामला लाता है। साप्ताहिक योजना बैठक नियमित रूप से दो घंटे चलती है क्योंकि हर चर्चा को पूरा होने तक चलने दिया जाता है। एक developer ने एक label-printing library की “जाँच” में ग्यारह दिन बिताए हैं।

यह कार्य में [Parkinson's law](https://en.wikipedia.org/wiki/Parkinson%27s_law) है: काम इसके पूरा होने के लिए उपलब्ध समय भरने के लिए फैलता है। एक निश्चित अंत के बिना, सुविधाओं के बीच चुनने के लिए कोई मजबूर करने वाला function नहीं, कुछ आंशिक ship करने का कोई स्वाभाविक बिंदु नहीं, और रुककर यह पूछने का कोई संकेत नहीं कि वर्तमान दृष्टिकोण काम कर रहा है या नहीं। हर गतिविधि अपने आप में उचित है; योग एक project है जो कभी अभिसरित नहीं होता।

वह विकल्प जिसकी ओर अधिकांश संगठन हाथ बढ़ाते हैं, एक निश्चित तारीख़ के साथ एक निश्चित दायरा, अलग तरह से विफल होता है। जब तारीख़ निकट आती है और दायरा बचा रहता है, लोग overtime काम करते हैं, चुपचाप गुणवत्ता काटते हैं, या दोनों। देर से लोग जोड़ना चीज़ों को बदतर बनाता है, जैसा Fred Brooks ने [The Mythical Man-Month](https://en.wikipedia.org/wiki/The_Mythical_Man-Month) में देखा।

## संदर्भ और प्रभावी कारक

- **अनुमान अनिश्चित हैं।** आप शायद ही कभी पहले से ठीक जानते हैं कि काम में कितना समय लगेगा, इसलिए एक निश्चित दायरा और एक निश्चित तारीख़ दोनों का सम्मान नहीं हो सकता।
- **समय एकमात्र संसाधन है जिसे आप वापस नहीं पा सकते।** पैसे और दायरे पर फिर से बातचीत हो सकती है; एक चूकी तिमाही पर नहीं।
- **प्रतिक्रिया को एक लय चाहिए।** हितधारक, users, और स्वयं टीम नियमित निरीक्षण बिंदुओं से सबसे अच्छा सीखते हैं।
- **प्राथमिकता असहज है।** एक बाधा के बिना, टीमें यह चुनने से बचती हैं कि क्या नहीं करना है।
- **गुणवत्ता परिवर्तनीय नहीं होनी चाहिए।** अगर कुछ झुकना ही है, तो वह दायरा होना चाहिए, परीक्षण या कोड स्वास्थ्य नहीं।
- **लोगों को पूर्वानुमेयता चाहिए।** एक ज्ञात लय [टिकाऊ गति](../टिकाऊ-गति/) का समर्थन करती है; अंतहीन crunches नहीं।

## समाधान

एक अवधि चुनें, शुरू करने से पहले इसके लिए प्रतिबद्ध हों, और समय समाप्त होने पर गतिविधि समाप्त करें चाहे कितना भी किया गया हो। [project management triangle](https://en.wikipedia.org/wiki/Project_management_triangle) कहता है कि समय, लागत, और दायरा एक-दूसरे के विरुद्ध व्यापार करते हैं। timeboxing समय तय करती है (और आमतौर पर लागत, क्योंकि टीम निश्चित है), जो दायरे को परिवर्तनीय छोड़ता है। वह केवल तब काम करता है जब काम मूल्य द्वारा क्रमबद्ध हो, ताकि अंत से गिरने वाली मदें सबसे कम महत्वपूर्ण हों।

प्रतिभागी हैं:

- **Timebox**: एक स्पष्ट शुरुआत और अंत के साथ एक निश्चित अंतराल, जैसे एक दो-सप्ताह पुनरावृत्ति, एक एक-दिन [स्पाइक](../स्पाइक/), या एक पंद्रह-मिनट की बैठक।
- **एक प्राथमिकता वाला दायरा**: काम की एक क्रमबद्ध सूची, अक्सर [MoSCoW method](https://en.wikipedia.org/wiki/MoSCoW_method) (must have, should have, could have, won't have this time) से वर्गीकृत, ताकि आवश्यक चीज़ें आराम से फ़िट हों और कम प्राथमिकताएँ अनिश्चितता सोखें।
- **एक लक्ष्य**: एक वाक्य जो बताता है कि timebox किसके लिए है, जो इसके भीतर लाभ-हानि का मार्गदर्शन करता है।
- **एक गुणवत्ता मानदंड**: आमतौर पर [डेफ़िनिशन ऑफ़ डन](../डेफ़िनिशन-ऑफ़-डन/), जो दायरे के लचीले होने पर निश्चित रहता है।
- **box-के-अंत की समीक्षा**: जो किया गया उसका एक निरीक्षण, जिसके बाद अधूरी मदें स्वचालित रूप से आगे ले जाए जाने के बजाय फिर से प्राथमिकता के लिए backlog में लौटती हैं।

[Scrum](https://en.wikipedia.org/wiki/Scrum_(project_management)) framework timeboxes पर बना है। 2020 Scrum Guide Sprints को एक महीने या उससे कम की निश्चित-लंबाई वाली घटनाओं के रूप में वर्णित करती है, एक-महीने के Sprint के लिए Sprint Planning को अधिकतम आठ घंटे, Sprint Review को चार घंटे, और Sprint Retrospective को तीन घंटे तक timebox करती है, छोटे Sprints के लिए छोटी सीमाओं के साथ, और Daily Scrum को एक पंद्रह-मिनट की घटना बनाती है। Dynamic Systems Development Method (DSDM) timeboxes को MoSCoW प्राथमिकताओं के साथ जोड़ता है। Basecamp का *Shape Up* एक अनुमान के स्थान पर एक निश्चित “appetite” के साथ छह-सप्ताह के चक्र उपयोग करता है।

### यह अपने पड़ोसियों से कैसे भिन्न है

timeboxing सीमित करती है कि आप किसी चीज़ पर *कितनी देर* काम करते हैं। एक [वर्क-इन-प्रोग्रेस सीमा](../वर्क-इन-प्रोग्रेस-सीमा/) सीमित करती है कि आप एक साथ *कितनी* चीज़ों पर काम करते हैं। दोनों अच्छी तरह जुड़ते हैं, और Kanban टीमें अक्सर पुनरावृत्तियों के बिना WIP सीमाएँ उपयोग करती हैं। एक [टाइमआउट](../टाइमआउट/) runtime चचेरा भाई है: एक program एक निश्चित देरी के बाद एक call छोड़ देता है। timeboxing वही विचार मानव काम पर लागू करती है। एक [डेथ मार्च](../डेथ-मार्च/) वह है जो तब होता है जब एक समय-सीमा निश्चित है लेकिन दायरे को हिलने नहीं दिया जाता; एक timebox ठीक दायरे को झुकने देकर इससे बचता है।

## संरचना

```mermaid
flowchart LR
    B[Ordered backlog] --> P[Plan: fit musts within capacity, add shoulds and coulds]
    P --> W[Work within the box]
    W --> E{Time is up}
    E --> D[Done items: release or demo]
    E --> U[Unfinished items: back to backlog]
    D --> R[Review and retrospective]
    U --> B
    R --> B
```

योजना क्रमबद्ध backlog से खींचती है और box को भरती है ताकि must-haves क्षमता का एक अंश लें, अनुमान त्रुटि के लिए जगह छोड़ते हुए। काम अंत समय तक चलता है, योजना पूरी होने तक नहीं। सीमा पर, समाप्त मदें ship या प्रदर्शित होती हैं, अधूरी backlog में लौटती हैं जहाँ वे बाकी सबके साथ नए सिरे से प्रतिस्पर्धा करती हैं, और [रेट्रोस्पेक्टिव](../रेट्रोस्पेक्टिव/) अगली योजना में सबक़ खिलाता है।

## उदाहरण

यह TypeScript एक वितरण टीम के दो-सप्ताह के timebox को model करता है। योजना MoSCoW प्राथमिकताओं का उपयोग करके क्षमता के विरुद्ध काम फ़िट करती है, इस नियम के साथ कि must-haves क्षमता का अधिकतम 60% उपभोग कर सकते हैं। box बंद करना इसे कभी नहीं बढ़ाता; यह काम को विभाजित करता है और बाकी लौटाता है।

```typescript
type Priority = "must" | "should" | "could";

interface WorkItem {
  id: string;
  title: string;
  priority: Priority;
  estimateDays: number;
  status: "todo" | "in-progress" | "done";
}

interface Timebox {
  goal: string;
  startsOn: Date;
  endsOn: Date;
  capacityDays: number;
  items: WorkItem[];
}

const MUST_SHARE_LIMIT = 0.6;
const rank: Record<Priority, number> = { must: 0, should: 1, could: 2 };

export function planTimebox(
  goal: string,
  startsOn: Date,
  lengthDays: number,
  capacityDays: number,
  backlog: readonly WorkItem[],
): { timebox: Timebox; deferred: WorkItem[] } {
  const ordered = [...backlog].sort((a, b) => rank[a.priority] - rank[b.priority]);
  const mustDays = ordered.filter((i) => i.priority === "must").reduce((s, i) => s + i.estimateDays, 0);
  if (mustDays > capacityDays * MUST_SHARE_LIMIT) {
    throw new Error(
      `Must-haves need ${mustDays} days but only ${capacityDays * MUST_SHARE_LIMIT} fit safely; cut scope, not time.`,
    );
  }

  const items: WorkItem[] = [];
  const deferred: WorkItem[] = [];
  let used = 0;
  for (const item of ordered) {
    if (used + item.estimateDays <= capacityDays) {
      items.push({ ...item, status: "todo" });
      used += item.estimateDays;
    } else {
      deferred.push(item);
    }
  }

  const endsOn = new Date(startsOn);
  endsOn.setDate(endsOn.getDate() + lengthDays);
  return { timebox: { goal, startsOn, endsOn, capacityDays, items }, deferred };
}

export interface TimeboxOutcome {
  goal: string;
  delivered: WorkItem[];
  returnedToBacklog: WorkItem[];
  goalMet: boolean;
}

export function closeTimebox(box: Timebox, now: Date): TimeboxOutcome {
  if (now < box.endsOn) throw new Error("A timebox closes at its end time, not when the plan is finished.");
  const delivered = box.items.filter((i) => i.status === "done");
  // Unfinished work is not carried over automatically; it is reprioritized with everything else.
  const returnedToBacklog = box.items
    .filter((i) => i.status !== "done")
    .map((i) => ({ ...i, status: "todo" as const }));
  const goalMet = box.items.filter((i) => i.priority === "must").every((i) => i.status === "done");
  return { goal: box.goal, delivered, returnedToBacklog, goalMet };
}
```

यहाँ यह returns प्रवाह के लिए उपयोग होता है। एक सार्वजनिक छुट्टी और on-call कर्तव्य की गुंजाइश के बाद, टीम के पास दो सप्ताह में 16 developer-दिनों की क्षमता है।

```typescript
const backlog: WorkItem[] = [
  { id: "RET-1", title: "Start a return from order history", priority: "must", estimateDays: 4, status: "todo" },
  { id: "RET-2", title: "Generate prepaid return label", priority: "must", estimateDays: 5, status: "todo" },
  { id: "RET-3", title: "Email return confirmation", priority: "should", estimateDays: 2, status: "todo" },
  { id: "RET-4", title: "Refund to original payment method", priority: "should", estimateDays: 4, status: "todo" },
  { id: "RET-5", title: "Choose drop-off point on a map", priority: "could", estimateDays: 3, status: "todo" },
];

const { timebox, deferred } = planTimebox(
  "Customers can start a return and print a label without contacting support",
  new Date("2026-11-30"),
  14,
  16,
  backlog,
);
console.log(timebox.items.map((i) => i.id), deferred.map((i) => i.id));
// [ 'RET-1', 'RET-2', 'RET-3', 'RET-4' ] [ 'RET-5' ]

// Two weeks later: the label vendor's sandbox was down for two days, so the refund work did not finish.
for (const item of timebox.items) item.status = item.id === "RET-4" ? "in-progress" : "done";

const outcome = closeTimebox(timebox, new Date("2026-12-14"));
console.log(outcome.goalMet, outcome.returnedToBacklog.map((i) => i.id));
// true [ 'RET-4' ]
```

लक्ष्य पूरा हुआ क्योंकि must-haves अतिरिक्त जगह के साथ फ़िट हुए। refund काम backlog में लौटता है, जहाँ product स्वामी अगली बार इसे पहले रख सकते हैं, या तय कर सकते हैं कि drop-off map अब अधिक मायने रखता है। किसी ने box को “बस दो और दिन” नहीं बढ़ाया, और किसी ने refund निचोड़ने के लिए परीक्षण नहीं छोड़े।

## कब उपयोग करें

- काम खुले-अंत वाला है (अनुसंधान, डिज़ाइन, अन्वेषण) और बिना सीमा के फैल सकता है।
- आपको योजना, समीक्षा, और हितधारक प्रतिक्रिया के लिए एक नियमित लय चाहिए, जैसे पुनरावृत्तियाँ या release trains।
- बैठकें आदतन समय से अधिक चलती हैं या भटकती हैं: एक timebox और एक एजेंडा निर्धारित करें।
- एक टीम प्राथमिकता देने में संघर्ष करती है; एक निश्चित सीमा इस बारे में बातचीत मजबूर करती है कि सबसे अधिक क्या मायने रखता है।
- व्यक्तिगत focus काम, जहाँ एक छोटा timebox आपको जानबूझकर शुरू और बंद करने में मदद करता है।

## कब उपयोग न करें

- दायरा वास्तव में निश्चित और अविभाज्य है, उदाहरण के लिए एक नियामक बदलाव जो पूरा होने तक बेकार है। अगर चाहें तो चरणों को timebox करें, लेकिन ईमानदार रहें कि deliverable दायरा-चालित है।
- काम निरंतर और अप्रत्याशित रूप से आता है, जैसे operations या support। [वर्क-इन-प्रोग्रेस सीमा](../वर्क-इन-प्रोग्रेस-सीमा/) के साथ एक pull सिस्टम आमतौर पर पुनरावृत्तियों से बेहतर फ़िट होता है।
- box इतना छोटा है कि योजना और समीक्षा का overhead काम पर हावी है।
- नेतृत्व हर timebox को पूर्ण दायरे के वादे के रूप में मानेगा। तब box एक समय-सारणी के साथ एक [डेथ मार्च](../डेथ-मार्च/) बन जाता है।
- ऐसी गतिविधियाँ जहाँ बीच में रुकना असुरक्षित है, जैसे एक incident response या प्रगति में एक database migration। इसके बजाय checkpoints उपयोग करें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| अनुसंधान सहित किसी भी गतिविधि की लागत सीमित करता है | कुछ मूल्यवान काम समाप्त होने से पहले कट जाता है |
| प्राथमिकता और सबसे महत्वपूर्ण मदों का शुरुआती वितरण मजबूर करता है | काम बाँटने को प्रोत्साहित करता है, जो प्रयास खर्च करता है और कृत्रिम हो सकता है |
| प्रतिक्रिया और योजना के लिए एक पूर्वानुमेय लय बनाता है | box-के-अंत का दबाव टीमों को दायरे के बजाय गुणवत्ता काटने के लिए लुभा सकता है |
| हर सीमा पर, फिसलन को जल्दी दृश्यमान बनाता है | पुनरावृत्ति सीमाएँ योजना और समीक्षा overhead जोड़ती हैं |
| खुले-अंत वाले crunch को बदलकर स्थायी गति का समर्थन करता है | निश्चित boxes प्रवाह-आधारित, बाधा-चालित काम के साथ ख़राब फ़िट हो सकते हैं |

केंद्रीय तनाव box का सम्मान करने और चीज़ समाप्त करने के बीच है। एक बार timebox बढ़ाना हानिरहित लगता है, लेकिन यह box का मूल्य नष्ट कर देता है: अगर अंत हिल सकता है, तो यह अब कोई निर्णय मजबूर नहीं करता। दूसरी ओर, दायरे को कठोरता से काटना पुनरावृत्तियों में आधी बनी सुविधाएँ बिखरी छोड़ सकता है। समाधान इसमें निहित है कि आप box में क्या रखते हैं: काम को मूल्य द्वारा क्रमबद्ध करें, must-haves को क्षमता से अच्छी तरह नीचे रखें, मदों को समाप्त करने लायक छोटा बाँटें, और एक साझा [डेफ़िनिशन ऑफ़ डन](../डेफ़िनिशन-ऑफ़-डन/) के ज़रिए गुणवत्ता स्थिर रखें। तब box काम के खंडित हुए बिना निश्चित रह सकता है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **शुरू करने से पहले लंबाई तय करें, और इसे स्थिर रखें।** सुसंगत पुनरावृत्ति लंबाई समय के साथ throughput को तुलनीय बनाती है।
- **एक लक्ष्य बताएँ।** एक लक्ष्य टीम को आश्चर्य होने पर box के भीतर समझदार लाभ-हानि करने देता है।
- **must-haves को क्षमता से नीचे रखें।** DSDM मार्गदर्शन आमतौर पर must-haves को प्रयास के लगभग 60% तक रखता है; सटीक आँकड़ा गुंजाइश होने से कम मायने रखता है।
- **अधूरे काम को स्वचालित रूप से आगे न ले जाएँ।** इसे backlog में लौटाएँ और फिर से प्राथमिकता दें; box के दौरान परिस्थितियाँ बदलीं।
- **गुणवत्ता निश्चित रखें।** “box समाप्त हो रहा है” को कभी परीक्षण या समीक्षा छोड़ने का कारण न बनने दें।
- **बैठकों के लिए दृश्यमान घड़ियाँ उपयोग करें।** एक stand-up timebox केवल तब काम करता है जब कोई समय देखता है, जैसे [डेली स्टैंड-अप](../डेली-स्टैंड-अप/) में।
- **अनुसंधान को स्पष्ट रूप से timebox करें।** हर [स्पाइक](../स्पाइक/) के पास शुरू होने से पहले सहमत एक box होना चाहिए।

## संबंधित पैटर्न

- [स्पाइक](../स्पाइक/): एक timeboxed प्रयोग; box ही इसे एक project बनने से रोकता है।
- [वर्क-इन-प्रोग्रेस सीमा](../वर्क-इन-प्रोग्रेस-सीमा/): अवधि के बजाय समवर्तिता सीमित करती है; पूरक।
- [डेफ़िनिशन ऑफ़ डन](../डेफ़िनिशन-ऑफ़-डन/): निश्चित गुणवत्ता मानदंड जो गुणवत्ता के बजाय दायरे को परिवर्तनीय रखता है।
- [टिकाऊ गति](../टिकाऊ-गति/): timeboxes खुले-अंत वाले crunch को लय से बदलकर इसका समर्थन करते हैं।
- [रेट्रोस्पेक्टिव](../रेट्रोस्पेक्टिव/) और [डेली स्टैंड-अप](../डेली-स्टैंड-अप/): अधिकांश agile लयों में timeboxed घटनाएँ।
- [डेथ मार्च](../डेथ-मार्च/): समय और दायरे को एक साथ तय करने का परिणाम।
- [टाइमआउट](../टाइमआउट/): run time पर एक अकेली दूरस्थ call पर लागू वही विचार।

## संदर्भ और आगे पढ़ने के लिए

- Ken Schwaber और Jeff Sutherland, *The Scrum Guide*, 2020। <https://scrumguides.org/scrum-guide.html>
- Barry Boehm और Richard Turner, *Balancing Agility and Discipline: A Guide for the Perplexed*, Addison-Wesley, 2004। schedule as independent variable पर चर्चा करती है।
- Ryan Singer, *Shape Up: Stop Running in Circles and Ship Work that Matters*, Basecamp, 2019। <https://basecamp.com/shapeup>
- Frederick P. Brooks Jr., *The Mythical Man-Month: Essays on Software Engineering*, वर्षगाँठ संस्करण, Addison-Wesley, 1995।
- C. Northcote Parkinson, *Parkinson's Law, and Other Studies in Administration*, Houghton Mifflin, 1957।
- Francesco Cirillo, *The Pomodoro Technique*, Currency, 2018।
- Agile Alliance, “Timebox”, Agile Glossary। <https://agilealliance.org/glossary/timebox/>
- Wikipedia, “Timeboxing”। <https://en.wikipedia.org/wiki/Timeboxing>
