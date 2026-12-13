---
title: यूज़र स्टोरी
slug: यूज़र-स्टोरी
category: organizational
kind: pattern
summary: कार्यक्षमता के एक छोटे टुकड़े का उस व्यक्ति के दृष्टिकोण से वर्णन करें जो इसे चाहता है, एक बातचीत और परीक्षण योग्य स्वीकृति मानदंडों के एक समूह के लिए एक प्लेसहोल्डर के रूप में।
aliases:
  - यूज़र स्टोरी
  - उपयोगकर्ता कहानी
  - स्टोरी
  - एजाइल यूज़र स्टोरी
  - User Story
  - Story
  - Agile user story
tags:
  - agile
  - requirements
  - planning
  - extreme-programming
related:
  - डेफ़िनिशन-ऑफ़-डन
  - बिहेवियर-ड्रिवन-डेवलपमेंट
  - गिवन-व्हेन-देन
  - वॉकिंग-स्केलेटन
  - मिनिमम-वायबल-प्रोडक्ट
  - स्पाइक
  - क्रॉस-फ़ंक्शनल-टीम
  - बिग-डिज़ाइन-अप-फ़्रंट
---
# यूज़र स्टोरी

## सारांश

एक user story किसी ऐसी चीज़ का एक छोटा विवरण है जो एक user चाहता है, उनकी भाषा में लिखा, कुछ दिनों में समाप्त करने लायक छोटा। यह जानबूझकर अधूरी है: card एक बातचीत करने का एक अनुस्मारक है, और वह बातचीत जो विवरण उत्पन्न करती है वे स्वीकृति मानदंडों के रूप में पकड़े जाते हैं जो हर किसी को बताते हैं कि story कब done है। stories बड़े आवश्यकता दस्तावेज़ को छोटे, मूल्यवान, परीक्षण योग्य टुकड़ों की एक धारा से बदलती हैं।

## अन्य नाम

स्टोरी (Story); एजाइल यूज़र स्टोरी (agile user story)। टीमें अक्सर “ticket” या “card” कहती हैं, हालाँकि एक issue tracker में एक ticket केवल पात्र है, story नहीं।

## उद्देश्य

आवश्यकताओं को उस मूल्य पर केंद्रित रखें जो एक वास्तविक व्यक्ति प्राप्त करता है, काम को उन टुकड़ों में बाँटें जिनमें से हर एक कुछ उपयोग योग्य वितरित करता है, और एक आवश्यकता के विवरण को एक दस्तावेज़ से उन लोगों के बीच एक बातचीत में ले जाएँ जिन्हें इसकी ज़रूरत है और जो इसे बनाते हैं।

## समस्या

एक grocery शृंखला चाहती है कि ग्राहक online order करें और store में pickup करें। product manager एक 40-पृष्ठ विनिर्देश लिखता है: pickup slots, प्रतिस्थापन, सूचनाएँ, भुगतान holds, स्टाफ़ picking screens, parking-bay check-in। engineering इसे एक पाँच-महीने के project के रूप में अनुमानित करती है। तीन महीने में, टीम के पास एक सुंदर slot-booking engine है और कुछ भी नहीं जो एक ग्राहक उपयोग कर सके। विनिर्देश ने कहा “सिस्टम ग्राहक को एक pickup window चुनने देगा”, लेकिन किसी ने नहीं पूछा कि एक store कितनी windows स्टाफ़ कर सकता है, इसलिए engine 15-मिनट की windows का समर्थन करता है जिन्हें stores पूरा नहीं कर सकते। दस्तावेज़ ग़लत चीज़ों के बारे में सटीक था और सही चीज़ों के बारे में मौन।

गहरी समस्याएँ संरचनात्मक हैं। पहले से लिखा एक विनिर्देश किसी के कुछ सीखने से पहले अनुमानों को जमा देता है। यह सिस्टम घटक द्वारा व्यवस्थित है, इसलिए इसका कोई टुकड़ा अकेले ship करने लायक नहीं। और यह निर्माताओं को ज़रूरत समझने के बजाय शब्दों को लागू करने के लिए प्रोत्साहित करता है, क्योंकि ज़रूरत जानने वाले व्यक्ति ने एक दस्तावेज़ सौंपा और चला गया।

## संदर्भ और प्रभावी कारक

- **मूल्य केवल तब आता है जब कुछ ship होता है।** एक आधा बना घटक users को कुछ नहीं देता; एक पतला end-to-end टुकड़ा उन्हें आज कुछ देता है और आपको प्रतिक्रिया देता है।
- **लिखे शब्द एक हानिपूर्ण channel हैं।** एक आवश्यकता की सबसे समृद्ध समझ users और domain विशेषज्ञों के दिमाग़ों में रहती है, और यह बातचीत और उदाहरणों के ज़रिए सबसे अच्छी तरह स्थानांतरित होती है।
- **योजनाओं को इकाइयाँ चाहिए।** टीमों को अभी भी अनुमान लगाना, प्राथमिकता देना, और प्रगति ट्रैक करना है, इसलिए उन्हें तुलना करने लायक छोटी और समान काम की इकाइयाँ चाहिए।
- **“Done” जाँचने योग्य होना चाहिए।** सहमत मानदंडों के बिना, “done” का मतलब है “developer ने टाइप करना बंद कर दिया”।
- **कुछ विवरण बने रहने चाहिए।** विनियमित नियम, किनारे के मामले, और बातचीत में लिए निर्णय कहीं लिखे जाने चाहिए, वरना बातचीत खो जाती है।
- **छोटे टुकड़े समन्वय खर्च करते हैं।** काम को बारीकी से बाँटना प्रबंधित करने के लिए अधिक मदें बनाता है, और कुछ टुकड़े घटकों में सोचने वाले engineers को कृत्रिम लगते हैं।

## समाधान

हर आवश्यकता को तीन भागों वाली एक user story के रूप में व्यक्त करें, जिन्हें Ron Jeffries ने “तीन Cs” नाम दिया:

- **Card**: एक छोटा कथन, अक्सर template “एक *भूमिका* के रूप में, मैं *क्षमता* चाहता हूँ, ताकि *लाभ*” में। template एक संकेत है, क़ानून नहीं; इसका काम यह नाम देना है कि किसे लाभ होता है और क्यों।
- **Conversation**: product स्वामी, developers, testers, और आदर्श रूप से वास्तविक users के बीच चर्चा, जहाँ story बनने से ठीक पहले विवरण तय होते हैं।
- **Confirmation**: स्वीकृति मानदंड, आदर्श रूप से ठोस उदाहरण, जो तय करते हैं कि story done है या नहीं। उदाहरणों के रूप में लिखे, वे स्वाभाविक रूप से स्वचालित [acceptance tests](https://en.wikipedia.org/wiki/Acceptance_testing) में बदल जाते हैं।

अच्छी stories Bill Wake की INVEST checklist को पूरा करती हैं: **I**ndependent (किसी भी क्रम में बनाई जा सकती है), **N**egotiable (विवरण बातचीत तक खुले हैं), **V**aluable (टीम के बाहर किसी को परवाह है), **E**stimable (टीम इसे आकार देने के लिए पर्याप्त समझती है), **S**mall (एक पुनरावृत्ति में आराम से फ़िट होती है, आमतौर पर कुछ दिनों का काम), और **T**estable (आप confirmation लिख सकते हैं)।

प्रतिभागी हैं:

- **ग्राहक या product स्वामी**: backlog का स्वामी है और तय करता है कि क्या मूल्यवान है और किस क्रम में।
- **वितरण टीम**: developers, testers, और designers जो प्रश्न पूछते हैं, stories बाँटते हैं, अनुमान लगाते हैं, और बनाते हैं। एक [क्रॉस-फ़ंक्शनल टीम](../क्रॉस-फ़ंक्शनल-टीम/) एक story को सौंपे बिना end to end ले जा सकती है।
- **Backlog**: stories की एक क्रमबद्ध सूची, शीर्ष पर सबसे विस्तृत और नीचे मोटी (बड़ी, अविभाजित stories को आमतौर पर epics कहा जाता है)।
- **स्वीकृति मानदंड**: सहमत उदाहरण जो story की पुष्टि करते हैं, हर story पर लागू गुणवत्ता मानकों के लिए टीम की [डेफ़िनिशन ऑफ़ डन](../डेफ़िनिशन-ऑफ़-डन/) के विरुद्ध जाँचे गए।

मुख्य कदम बाँटना है। जब एक story बहुत बड़ी है, इसे architecture के बजाय user के पथ के साथ बाँटें: “store पर एक order pickup करें” बनता है “एक निश्चित दैनिक सूची से एक pickup slot book करें”, फिर “order तैयार होने पर एक text पाएँ”, फिर “parking lot से check in करें”। हर टुकड़ा user interface, तर्क, और data से कटता है, इसलिए हर एक ship हो सकता है।

## संरचना

```mermaid
flowchart LR
    Need[User need] --> Card["Card: As a role, I want X, so that Y"]
    Card --> Backlog[(Ordered backlog)]
    Backlog -->|top of backlog| Conv[Conversation: product, dev, test]
    Conv --> Split{Too big?}
    Split -->|yes| Card
    Split -->|no| Crit[Confirmation: acceptance criteria as examples]
    Crit --> Build[Build and automate checks]
    Build --> Done{Criteria pass and Definition of Done met?}
    Done -->|yes| Ship[Ship and gather feedback]
    Ship --> Need
```

एक ज़रूरत एक card बनती है और backlog में प्रवेश करती है। जैसे-जैसे यह शीर्ष तक उठती है, टीम बातचीत करती है, बहुत बड़ी होने पर इसे बाँटती है, और ठोस उदाहरणों पर सहमत होती है। उदाहरण स्वचालित परीक्षण बनते हैं, story तब तक बनती है जब तक वे पास न हों और Definition of Done पूरी न हो, और इसे ship करना प्रतिक्रिया उत्पन्न करता है जो नई ज़रूरतें बनाती है। loop डिज़ाइन से छोटा है: दिन, महीने नहीं।

## उदाहरण

stories लोगों के दिमाग़ों और cards पर रहती हैं, लेकिन उनकी confirmation कोड में रह सकती है। यह उदाहरण दो चीज़ें दिखाता है जो एक टीम वास्तव में TypeScript में लिख सकती है: एक lint के साथ एक छोटा typed model जो backlog refinement के दौरान सामान्य INVEST समस्याओं को चिह्नित करता है, और निष्पादन योग्य परीक्षणों के रूप में लिखे एक story के स्वीकृति मानदंड।

```typescript
export interface AcceptanceCriterion {
  given: string;
  when: string;
  then: string;
}

export interface UserStory {
  id: string;
  role: string;
  capability: string;
  benefit: string;
  estimatePoints?: number;
  dependsOn: string[];
  criteria: AcceptanceCriterion[];
}

export interface StoryWarning {
  storyId: string;
  letter: "I" | "N" | "V" | "E" | "S" | "T";
  message: string;
}

const TECHNICAL_ROLES = /^(developer|system|database|backend|api)$/i;
const IMPLEMENTATION_WORDS = /\b(table|endpoint|microservice|refactor|kafka|redis|schema)\b/i;

export function lintStory(story: UserStory, maxPoints = 8): StoryWarning[] {
  const warnings: StoryWarning[] = [];
  const warn = (letter: StoryWarning["letter"], message: string) =>
    warnings.push({ storyId: story.id, letter, message });

  if (story.dependsOn.length > 0) {
    warn("I", `depends on ${story.dependsOn.join(", ")}; consider reordering or merging`);
  }
  if (IMPLEMENTATION_WORDS.test(story.capability)) {
    warn("N", "capability names an implementation; describe the user's need instead");
  }
  if (TECHNICAL_ROLES.test(story.role.trim()) || story.benefit.trim() === "") {
    warn("V", "no user-facing role or benefit; who outside the team cares?");
  }
  if (story.estimatePoints === undefined) {
    warn("E", "not estimated; the team may need a conversation or a spike first");
  } else if (story.estimatePoints > maxPoints) {
    warn("S", `${story.estimatePoints} points exceeds ${maxPoints}; split along the user's path`);
  }
  if (story.criteria.length === 0) {
    warn("T", "no acceptance criteria; agree on concrete examples before starting");
  }
  return warnings;
}

export function describe(story: UserStory): string {
  return `As a ${story.role}, I want ${story.capability}, so that ${story.benefit}.`;
}
```

refinement के दौरान टीम backlog के शीर्ष पर lint चलाती है। यह एक बातचीत शुरू करने वाला है, gate नहीं:

```typescript
const backlog: UserStory[] = [
  {
    id: "PICK-12",
    role: "shopper",
    capability: "to choose a pickup slot from today's available windows",
    benefit: "I can collect my groceries on my way home from work",
    estimatePoints: 3,
    dependsOn: [],
    criteria: [
      {
        given: "the store offers 17:00-18:00 with 2 of 20 slots left",
        when: "I open the pickup page at 15:30",
        then: "I see 17:00-18:00 marked as 'almost full'",
      },
      {
        given: "the 17:00-18:00 window has 0 slots left",
        when: "I open the pickup page",
        then: "the window is shown but cannot be selected",
      },
    ],
  },
  {
    id: "PICK-13",
    role: "backend",
    capability: "a slots table with a Redis cache",
    benefit: "",
    dependsOn: ["PICK-12"],
    criteria: [],
  },
];

for (const story of backlog) {
  for (const w of lintStory(story)) console.log(`${w.storyId} [${w.letter}] ${w.message}`);
}
// PICK-13 [I] depends on PICK-12; consider reordering or merging
// PICK-13 [N] capability names an implementation; describe the user's need instead
// PICK-13 [V] no user-facing role or benefit; who outside the team cares?
// PICK-13 [E] not estimated; the team may need a conversation or a spike first
// PICK-13 [T] no acceptance criteria; agree on concrete examples before starting
```

PICK-13 एक story का भेस पहने एक तकनीकी कार्य है। सुधार इसे PICK-12 में मोड़ना है, जिसके टुकड़े को पहले से slots संग्रहीत करने के लिए एक जगह चाहिए।

PICK-12 की confirmation तब निष्पादन योग्य बनती है। बातचीत से हर उदाहरण Node के अंतर्निहित test runner का उपयोग करते हुए, उन्हीं शब्दों में, एक परीक्षण से map होता है:

```typescript
import { test } from "node:test";
import assert from "node:assert/strict";

interface PickupWindow { start: string; end: string; capacity: number; booked: number }
interface WindowView { label: string; status: "open" | "almost-full" | "full"; selectable: boolean }

export function presentWindows(windows: PickupWindow[], almostFullBelow = 3): WindowView[] {
  return windows.map((w) => {
    const left = w.capacity - w.booked;
    const status = left <= 0 ? "full" : left < almostFullBelow ? "almost-full" : "open";
    return { label: `${w.start}-${w.end}`, status, selectable: left > 0 };
  });
}

test("PICK-12: a window with 2 of 20 slots left is marked almost full", () => {
  const [view] = presentWindows([{ start: "17:00", end: "18:00", capacity: 20, booked: 18 }]);
  assert.equal(view.status, "almost-full");
  assert.equal(view.selectable, true);
});

test("PICK-12: a full window is shown but cannot be selected", () => {
  const [view] = presentWindows([{ start: "17:00", end: "18:00", capacity: 20, booked: 20 }]);
  assert.deepEqual(view, { label: "17:00-18:00", status: "full", selectable: false });
});
```

परीक्षण नाम story ID और उदाहरण उद्धृत करते हैं, इसलिए एक विफल build सीधे उस बातचीत की ओर इशारा करता है जिसने नियम उत्पन्न किया। [बिहेवियर-ड्रिवन डेवलपमेंट](../बिहेवियर-ड्रिवन-डेवलपमेंट/) का अभ्यास करने वाली टीमें इसे [गिवन-व्हेन-देन](../गिवन-व्हेन-देन/) परिदृश्यों के साथ आगे ले जाती हैं जिन्हें product स्वामी पढ़ सकता है।

## कब उपयोग करें

- टीम पुनरावृत्त रूप से वितरित करती है और हर एक या दो सप्ताह में छोटे increments ship या प्रदर्शित कर सकती है।
- आवश्यकताएँ अनिश्चित हैं या users के काम करते software देखने के साथ बदलेंगी।
- ज़रूरत समझने वाले लोग इसे बनाने वाले लोगों से बात करने के लिए उपलब्ध हैं, कम से कम नियमित रूप से।
- आपको प्राथमिकता देने और पूर्वानुमान के लिए काम की इकाइयाँ चाहिए, और आप चाहते हैं कि वे इकाइयाँ व्यवसाय के लिए सार्थक हों।
- आप स्वीकृति परीक्षण चाहते हैं जो एक बताई user ज़रूरत तक पहुँचें।

## कब उपयोग न करें

- काम वास्तव में तकनीकी है जिसका कोई user-दृश्यमान प्रभाव नहीं, जैसे एक database engine upgrade करना। इसे एक कार्य कहें और इसे एक स्पष्ट परिणाम दें; “एक database के रूप में, मैं चाहता हूँ...” मजबूर करना किसी की मदद नहीं करता।
- आवश्यकता एक निश्चित बाहरी नियम है, जैसे एक विनियमन या एक प्रकाशित protocol, जहाँ विनिर्देश पहले से मौजूद है और समझौता योग्य नहीं। इसका संदर्भ दें और इसके विरुद्ध स्वीकृति मानदंड लिखें।
- ज़रूरत समझने वाला कोई बातचीत के लिए उपलब्ध नहीं। अकेला card बहुत पतला है, और आप जल्दी ग़लत चीज़ बनाएँगे।
- काम एक अज्ञात परिणाम वाला अनुसंधान है। stories लिखने के लिए पर्याप्त सीखने के लिए एक timeboxed [स्पाइक](../स्पाइक/) उपयोग करें।
- अनुबंध पहले से एक पूर्ण, sign-off दायरा माँगते हैं। stories अभी भी आंतरिक रूप से काम व्यवस्थित कर सकती हैं, लेकिन वे अनुबंध को नहीं बदलेंगी।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| काम की हर इकाई को एक user और एक लाभ से बँधा रखती है | छोटे card को पूरी आवश्यकता समझना आसान है |
| छोटे टुकड़े जल्दी ship होते हैं और प्रतिक्रिया उत्पन्न करते हैं | अच्छी तरह बाँटना एक कौशल है; ख़राब विभाजन ऐसे टुकड़े बनाते हैं जिन्हें कोई उपयोग नहीं कर सकता |
| बातचीत मौन ज्ञान स्थानांतरित करती है जो दस्तावेज़ खो देते हैं | उस ज्ञान को रखने वाले लोगों तक पहुँच पर निर्भर |
| स्वीकृति मानदंड done की एक साझा, परीक्षण योग्य परिभाषा देते हैं | कई stories में बिखरे विवरण को एक पूरे के रूप में देखना कठिन |
| तुलनीय आकार योजना और पूर्वानुमान संभव बनाते हैं | टीमें points के साथ खेल सकती हैं या template को अनुष्ठान मान सकती हैं |

केंद्रीय तनाव बातचीत और दस्तावेज़ीकरण के बीच है। stories दाँव लगाती हैं कि समझ बात करके बनती है और उदाहरणों से पुष्ट होती है, जो तब काम करता है जब product लोग और engineers निकटता से काम करते हैं और domain सीखने योग्य है। वे तब संघर्ष करती हैं जब ज्ञान कई हितधारकों में फैला है, जब सिस्टम इतना बड़ा है कि कोई cards के एक ढेर से पूरा नहीं देख सकता, या जब टीम घूमती है और बातचीतें चली जाती हैं। stories को वितरण की इकाई के रूप में रखें, और बड़ी तस्वीर रखने के लिए बस पर्याप्त स्थायी संदर्भ (एक story map, एक domain शब्दावली, कुछ architecture नोट्स) जोड़ें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **ऊर्ध्वाधर रूप से बाँटें।** सामान्य विभाजन कदम: workflow चरण द्वारा, व्यावसायिक नियम द्वारा, data भिन्नता द्वारा, पहले happy path और बाद में किनारे के मामले, “अभी सरल संस्करण, बाद में बेहतर संस्करण” द्वारा। एक story जो केवल एक database table वितरित करती है एक क्षैतिज टुकड़ा है।
- **मानदंडों को उदाहरणों के रूप में लिखें।** “उपलब्धता सही दिखाता है” परीक्षण योग्य नहीं; “20 में से 2 बचे लगभग भरा दिखाता है” एक परीक्षण है।
- **ठीक समय पर परिष्कृत करें।** backlog के शीर्ष को एक या दो सप्ताह आगे विस्तृत करें। तल को विस्तृत करना sticky notes के साथ [बिग डिज़ाइन अप फ़्रंट](../बिग-डिज़ाइन-अप-फ़्रंट/) है।
- **stories का नक्शा बनाएँ।** Jeff Patton का story mapping stories को एक user यात्रा के चरणों के तहत व्यवस्थित करता है, जो उस बड़ी तस्वीर को पुनः प्राप्त करता है जो एक सपाट backlog खो देता है और end to end काम करने वाला पहला release चुनने में मदद करता है, बहुत कुछ एक [वॉकिंग स्केलेटन](../वॉकिंग-स्केलेटन/) की तरह।
- **template पर अति-भरोसा न करें।** “एक user के रूप में, मैं एक बटन चाहता हूँ” template पास करता है और कुछ नहीं कहता। एक विशिष्ट भूमिका और एक वास्तविक लाभ का नाम दें।
- **एक साथ अनुमान लगाएँ।** [planning poker](https://en.wikipedia.org/wiki/Planning_poker) जैसी सापेक्ष आकार तकनीकें ज़्यादातर इसलिए उपयोगी हैं क्योंकि असहमति ग़लतफ़हमी को जल्दी सामने लाती है।

## ज्ञात उपयोग

- एक्सट्रीम प्रोग्रामिंग ने 1990 के दशक के अंत में stories को अपनी योजना इकाई के रूप में प्रस्तुत किया, और Kent Beck की *Extreme Programming Explained* उनका वर्णन करती है।
- स्क्रम टीमें बहुत सामान्य रूप से Product Backlog मदों को stories के रूप में व्यक्त करती हैं, हालाँकि Scrum Guide स्वयं प्रारूप की माँग नहीं करती।
- जीरा और Azure DevOps जैसे issue trackers “Story” को एक अंतर्निहित काम मद प्रकार के रूप में ship करते हैं।
- कुकुम्बर और SpecFlow-शैली उपकरण एक story के confirmation हिस्से को निष्पादन योग्य परिदृश्यों में बदलते हैं।

## संबंधित पैटर्न

- [डेफ़िनिशन ऑफ़ डन](../डेफ़िनिशन-ऑफ़-डन/): गुणवत्ता मानदंड जो हर story पर लागू होते हैं, हर story के अपने स्वीकृति मानदंडों के पूरक।
- [बिहेवियर-ड्रिवन डेवलपमेंट](../बिहेवियर-ड्रिवन-डेवलपमेंट/): confirmation को एक साझा, निष्पादन योग्य विनिर्देश में बढ़ाता है।
- [गिवन-व्हेन-देन](../गिवन-व्हेन-देन/): एक story के स्वीकृति मानदंड लिखने का एक सामान्य प्रारूप।
- [स्पाइक](../स्पाइक/): एक timeboxed जाँच जो stories लिखने और अनुमान लगाने के लिए पर्याप्त ज्ञान उत्पन्न करती है।
- [वॉकिंग स्केलेटन](../वॉकिंग-स्केलेटन/): एक पहला पतला end-to-end टुकड़ा, अक्सर एक नए product की पहली कुछ stories।
- [मिनिमम वायबल प्रोडक्ट](../मिनिमम-वायबल-प्रोडक्ट/): वास्तविक users के साथ एक व्यावसायिक परिकल्पना का परीक्षण करने के लिए चुनी stories का एक समूह।
- [क्रॉस-फ़ंक्शनल टीम](../क्रॉस-फ़ंक्शनल-टीम/): वह टीम आकार जो एक ऊर्ध्वाधर story को विचार से production तक ले जा सकता है।
- [बिग डिज़ाइन अप फ़्रंट](../बिग-डिज़ाइन-अप-फ़्रंट/): वह दृष्टिकोण जिसके विरुद्ध stories प्रतिक्रिया करती हैं।

## संदर्भ और आगे पढ़ने के लिए

- Mike Cohn, *User Stories Applied: For Agile Software Development*, Addison-Wesley, 2004। stories लिखने, बाँटने, और अनुमान लगाने पर मानक पुस्तक। <https://www.mountaingoatsoftware.com/books/user-stories-applied>
- Kent Beck और Cynthia Andres, *Extreme Programming Explained: Embrace Change*, दूसरा संस्करण, Addison-Wesley, 2004।
- Ron Jeffries, “Essential XP: Card, Conversation, Confirmation”, 2001। <https://ronjeffries.com/xprog/articles/expcardconversationconfirmation/>
- Bill Wake, “INVEST in Good Stories, and SMART Tasks”, XP123, 2003।
- Jeff Patton, *User Story Mapping: Discover the Whole Story, Build the Right Product*, O'Reilly Media, 2014।
- Martin Fowler, “UserStory”, martinfowler.com। <https://martinfowler.com/bliki/UserStory.html>
- Gojko Adzic, *Specification by Example*, Manning, 2011।
- Wikipedia, “User story”। <https://en.wikipedia.org/wiki/User_story>
