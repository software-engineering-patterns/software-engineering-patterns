---
title: क्रॉस-फ़ंक्शनल टीम
slug: क्रॉस-फ़ंक्शनल-टीम
category: organizational
kind: pattern
summary: एक विचार को चलते, समर्थित software में बदलने के लिए आवश्यक हर कौशल (product, design, development, परीक्षण, operations) को एक टीम में रखें ताकि काम अन्य विभागों को handoffs के बिना बहे।
aliases:
  - क्रॉस-फ़ंक्शनल टीम
  - बहु-कार्यात्मक टीम
  - बहुविषयक टीम
  - संपूर्ण टीम
  - Cross-Functional Team
  - Multidisciplinary Team
  - Whole Team
tags:
  - team-organization
  - devops
  - agile
  - flow
related:
  - टू-पिज़्ज़ा-टीम
  - फ़ीचर-टीम
  - स्ट्रीम-अलाइन्ड-टीम
  - एनेबलिंग-टीम
  - प्लेटफ़ॉर्म-टीम
  - डेफ़िनिशन-ऑफ़-डन
  - हीरो-डेवलपर
  - कॉनवे-का-नियम
---
# क्रॉस-फ़ंक्शनल टीम

## सारांश

एक cross-functional टीम में काम के एक टुकड़े को विचार से production तक ले जाने और इसे चलाए रखने के लिए आवश्यक सभी कौशल होते हैं: product सोच, design, development, परीक्षण, data, और operations। एक design विभाग, एक development विभाग, एक QA विभाग, और एक operations विभाग के बीच काम पास करने के बजाय, एक टीम इसे एक साथ करती है। लक्ष्य यह नहीं कि हर कोई सब कुछ कर सके, बल्कि यह कि टीम समग्र रूप से कर सके।

## अन्य नाम

बहुविषयक टीम (Multidisciplinary Team), संपूर्ण टीम (Whole Team)। Extreme Programming (XP) ग्राहकों, testers, और developers को एक टीम में शामिल करने की प्रथा के लिए “Whole Team” उपयोग करता है। DevOps वाक्यांश “you build it, you run it” उसी विचार के operations पक्ष का वर्णन करता है।

## उद्देश्य

एक टीम को अपने काम को वितरित और संचालित करने के लिए कौशल का पूरा समूह और अधिकार देकर कार्यात्मक विभागों के बीच handoffs हटाएँ, ताकि प्रतिक्रिया loops छोटे हों और ज़िम्मेदारी अविभाजित हो।

## समस्या

एक स्वास्थ्य बीमा कंपनी कार्य द्वारा संगठित होती है। business analysts आवश्यकता दस्तावेज़ लिखते हैं। एक UX विभाग mockups बनाता है। developers बनाते हैं। एक अलग QA विभाग परीक्षण करता है। एक database administration (DBA) समूह schema बदलाव अनुमोदित करता है। एक operations समूह हर महीने के दूसरे मंगलवार को deploy करता है और चीज़ें टूटने पर page किया जाता है।

एक product स्वामी एक “अपना claims इतिहास PDF के रूप में download करें” बटन जोड़ना चाहते हैं। analyst का दस्तावेज़ दो सप्ताह लेता है। UX तीन सप्ताह के लिए बुक है। development चार दिन लेता है, लेकिन एक index जोड़ने का DBA ticket एक सप्ताह लेता है। QA पाता है कि PDF लंबे नामों पर टूटता है और इसे वापस भेजता है, और सुधार अगले QA चक्र की प्रतीक्षा करता है। operations इसे मासिक window में deploy करता है, पाता है कि PDF library को servers पर एक font package चाहिए, और roll back करता है। बनाने में चार दिन लगी सुविधा ग्यारह सप्ताह बाद ग्राहकों तक पहुँचती है।

हर विभाग ने अपने मापदंडों से अपना काम अच्छी तरह किया। हर handoff ने, हालाँकि, एक queue जोड़ी, कुछ context खोया, और समस्याओं की खोज को उन लोगों से दूर किया जो उन्हें ठीक कर सकते थे। जब PDF रात 2 बजे production में विफल हुआ, page किए गए लोगों ने कभी कोड नहीं देखा था, और जिन लोगों ने इसे लिखा उन्होंने एक सप्ताह बाद एक ticket से विफलता के बारे में जाना।

## संदर्भ और प्रभावी कारक

- **software वितरण को कई कौशल चाहिए।** डिज़ाइन, निर्माण, परीक्षण, सुरक्षा, deployment, और संचालन सभी आवश्यक हैं, और कुछ ही व्यक्ति उन सभी में विशेषज्ञ हैं।
- **handoffs queues बनाते हैं।** हर कार्यात्मक सीमा प्रतीक्षा समय और खोए context के साथ एक [hand-off](https://en.wikipedia.org/wiki/Hand-off) है।
- **प्रतिक्रिया तेज़ होनी चाहिए।** कोड लिखने वाले व्यक्ति द्वारा, उसी दिन, पाए दोष सस्ते हैं। हफ़्तों बाद किसी और द्वारा पाए दोष महँगे हैं।
- **विशेषज्ञ साथी चाहते हैं।** एक product टीम पर एक अकेला tester या designer अलग-थलग महसूस कर सकता है और पेशेवर रूप से बढ़ना बंद कर सकता है।
- **कुछ कौशल दुर्लभ हैं।** हर टीम में एक रखने के लिए पर्याप्त सुरक्षा engineers या data scientists नहीं हो सकते।
- **ज़िम्मेदारी बँटनी नहीं चाहिए।** जब गुणवत्ता QA की और uptime operations का हो, तो developers किसी के लिए जवाबदेह नहीं।

## समाधान

हर टीम को एक उत्पाद, एक सुविधा क्षेत्र, या एक value stream के आसपास बनाएँ, और इसे उन कौशलों से स्टाफ़ करें जिनकी उस काम को अधिकांश समय ज़रूरत है। टीम को खोज से संचालन तक परिणाम के लिए ज़िम्मेदार बनाएँ। एक साझा [डेफ़िनिशन ऑफ़ डन](../डेफ़िनिशन-ऑफ़-डन/) उपयोग करें जिसमें परखा, deployed, और monitored शामिल हो, ताकि “done” एक कार्यात्मक सीमा पर घोषित न किया जा सके।

प्रतिभागी हैं:

- **टीम**: आमतौर पर पाँच से नौ लोग ([टू-पिज़्ज़ा टीम](../टू-पिज़्ज़ा-टीम/) देखें) जैसे एक product स्वामी, एक designer, कई developers, परीक्षण में मज़बूत कोई, और operations में मज़बूत कोई के मिश्रण के साथ। लोग एक प्राथमिक विशेषता रखते हैं और द्वितीयक कौशल बढ़ाते हैं, जिसे अक्सर “T-shaped” कहा जाता है।
- **साझा लक्ष्य**: एक product परिणाम जिसकी पूरी टीम स्वामी है, न कि “आवश्यकताएँ हस्ताक्षरित” या “परीक्षण पास” जैसा एक कार्यात्मक deliverable।
- **सहायक टीमें**: self-service infrastructure के लिए [प्लेटफ़ॉर्म टीम](../प्लेटफ़ॉर्म-टीम/), और सुरक्षा या प्रदर्शन जैसे दुर्लभ कौशलों के लिए [एनेबलिंग टीम](../एनेबलिंग-टीम/), जो काम छीनने के बजाय coach करती है।
- **Chapters या communities of practice**: cross-team समूह जहाँ विशेषज्ञ (testers, designers) टीमों में शिल्प और मानक साझा करते हैं।

[Cross-functional team](https://en.wikipedia.org/wiki/Cross-functional_team) एक व्यापक प्रबंधन शब्द है; software में यह अधिक विशिष्ट आकारों की नींव है। एक [फ़ीचर टीम](../फ़ीचर-टीम/) एक cross-functional टीम है जो सभी घटकों में भी काम करती है। एक [स्ट्रीम-अलाइन्ड टीम](../स्ट्रीम-अलाइन्ड-टीम/) व्यावसायिक बदलाव के एक प्रवाह से संरेखित एक cross-functional टीम है। two-pizza नियम एक आकार सीमा जोड़ता है। आप आमतौर पर ये सभी गुण एक साथ चाहते हैं, लेकिन cross-functionality वह है जो विभागीय handoffs हटाती है।

## संरचना

```mermaid
flowchart LR
    subgraph Before["Functional silos"]
        direction LR
        A[Analysis] --> UX[Design] --> D[Development] --> Q[QA] --> O[Operations]
    end
    subgraph After["Cross-functional team"]
        direction TB
        PO[Product] --- DS[Design]
        DS --- DEV[Developers]
        DEV --- TQ[Testing]
        TQ --- OPS[Operations]
        OPS --- PO
    end
    Before -. reorganize .-> After
```

बाईं ओर, काम क्रम में विभागों से गुज़रता है, और हर तीर एक queue है। दाईं ओर, वही कौशल एक टीम में बैठते हैं और एक ही समय में एक ही मद पर एक साथ काम करते हैं। links एक loop बनाते हैं क्योंकि प्रतिक्रिया हर दिशा में जाती है: operations डेटा product निर्णयों तक पहुँचता है, और परीक्षण डिज़ाइन खोज के दौरान शुरू होता है।

## उदाहरण

एक cross-functional टीम को कवरेज (कोई हर आवश्यक कौशल कर सकता है) और गहराई (एक से अधिक व्यक्ति कर सकते हैं, ताकि टीम एक छुट्टी से बचे) चाहिए। नीचे का TypeScript एक टीम roster को उसके काम के लिए आवश्यक कौशलों के विरुद्ध जाँचता है और अंतरालों और विफलता के अकेले बिंदुओं की रिपोर्ट करता है, [bus factor](https://en.wikipedia.org/wiki/Bus_factor) का टीम-स्तरीय संस्करण। टीमें इसे योजना के दौरान चलाती हैं जब कोई शामिल होता या जाता है।

```typescript
type Skill = "product" | "ux-design" | "frontend" | "backend" | "testing" | "operations" | "data" | "security";
type Level = 1 | 2 | 3; // 1 = can help, 2 = can work alone, 3 = can teach

interface Member {
  name: string;
  skills: Partial<Record<Skill, Level>>;
  availability: number; // fraction of time on this team, 0..1
}

interface SkillRequirement {
  skill: Skill;
  minimumPeopleAtLevel2: number;
  canBeBorrowed: boolean; // true if an enabling team can supply it
}

interface CoverageReport {
  missing: Skill[];        // nobody at level 2 or above, and not borrowable
  borrowed: Skill[];       // provided by an enabling or platform team
  singlePointsOfFailure: { skill: Skill; person: string }[];
  learningPairs: { skill: Skill; expert: string; learner: string }[];
}

export function assessCoverage(members: readonly Member[], needs: readonly SkillRequirement[]): CoverageReport {
  const report: CoverageReport = { missing: [], borrowed: [], singlePointsOfFailure: [], learningPairs: [] };

  for (const need of needs) {
    const capable = members.filter((m) => (m.skills[need.skill] ?? 0) >= 2 && m.availability >= 0.5);
    if (capable.length === 0) {
      (need.canBeBorrowed ? report.borrowed : report.missing).push(need.skill);
      continue;
    }
    if (capable.length < need.minimumPeopleAtLevel2) {
      const expert = capable[0]!;
      report.singlePointsOfFailure.push({ skill: need.skill, person: expert.name });
      const learner = members.find((m) => m !== expert && (m.skills[need.skill] ?? 0) === 1);
      if (learner && (expert.skills[need.skill] ?? 0) === 3) {
        report.learningPairs.push({ skill: need.skill, expert: expert.name, learner: learner.name });
      }
    }
  }
  return report;
}
```

यहाँ समस्या की claims टीम है, पुनर्गठन के बाद:

```typescript
const claimsTeam: Member[] = [
  { name: "Priya", availability: 1, skills: { product: 3, data: 1 } },
  { name: "Marco", availability: 1, skills: { "ux-design": 3, frontend: 1 } },
  { name: "Hana", availability: 1, skills: { frontend: 3, backend: 2, testing: 2 } },
  { name: "Diego", availability: 1, skills: { backend: 3, operations: 3, data: 2 } },
  { name: "Sofia", availability: 1, skills: { testing: 3, backend: 1, operations: 1 } },
  { name: "Ken", availability: 0.3, skills: { backend: 2, frontend: 2 } },
];

const claimsNeeds: SkillRequirement[] = [
  { skill: "product", minimumPeopleAtLevel2: 1, canBeBorrowed: false },
  { skill: "ux-design", minimumPeopleAtLevel2: 1, canBeBorrowed: false },
  { skill: "frontend", minimumPeopleAtLevel2: 2, canBeBorrowed: false },
  { skill: "backend", minimumPeopleAtLevel2: 2, canBeBorrowed: false },
  { skill: "testing", minimumPeopleAtLevel2: 2, canBeBorrowed: false },
  { skill: "operations", minimumPeopleAtLevel2: 2, canBeBorrowed: false },
  { skill: "security", minimumPeopleAtLevel2: 1, canBeBorrowed: true },
];

console.log(assessCoverage(claimsTeam, claimsNeeds));
// {
//   missing: [],
//   borrowed: ["security"],
//   singlePointsOfFailure: [{ skill: "frontend", person: "Hana" }, { skill: "operations", person: "Diego" }],
//   learningPairs: [{ skill: "frontend", expert: "Hana", learner: "Marco" }, { skill: "operations", expert: "Diego", learner: "Sofia" }],
// }
```

report कहती है कि टीम cross-functional है (कुछ लापता नहीं), सुरक्षा के लिए एक enabling टीम पर निर्भर है, और इसके दो पतले स्थान हैं। Ken का frontend कौशल नहीं गिना जाता क्योंकि वे इस टीम पर केवल 30 प्रतिशत हैं, जो ठीक उस तरह की छिपी नाज़ुकता है जिसे एक साझा org chart छिपाता है। सुझाए सीखने के जोड़े एक सस्ता उपाय हैं: Marco frontend काम पर Hana के साथ जोड़ी बनाते हैं, Sofia Diego की on-call shifts में शामिल होती हैं।

## कब उपयोग करें

- काम नियमित रूप से विभागों (analysis, design, development, QA, operations, DBA) के बीच queues में प्रतीक्षा करता है।
- दोष देर से और उन्हें प्रस्तुत करने वालों के अलावा अन्य लोगों द्वारा पाए जाते हैं।
- आप चाहते हैं कि टीमें कार्यात्मक deliverables के लिए नहीं, production विश्वसनीयता सहित परिणामों के लिए जवाबदेह हों।
- आप [DevOps](https://en.wikipedia.org/wiki/DevOps), continuous delivery, या Scrum जैसा एक agile framework अपना रहे हैं, जो सभी cross-functional टीमें मानते हैं।
- उत्पाद को ऐसे क्षेत्रों में बाँटा जा सकता है जिनकी पाँच से नौ की एक अकेली टीम स्वामी हो सके।

## कब उपयोग न करें

- एक कौशल इतना दुर्लभ है कि इसे टीमों में फैलाना हर टीम को एक व्यक्ति के एक अंश के साथ छोड़ता है। यह दिखावा करने के बजाय कि हर टीम के पास यह है, इसे एक [एनेबलिंग टीम](../एनेबलिंग-टीम/) या एक विशेषज्ञ टीम में केंद्रित करें।
- काम एक गहरी, संकीर्ण विशेषता है, जैसे एक compiler back end या एक संख्यात्मक solver, जहाँ टीम आवश्यकता से ज़्यादातर एक प्रकार के विशेषज्ञ हैं।
- विनियम स्वतंत्र सत्यापन माँगते हैं, जैसे बनाने वाले लोगों और releases अनुमोदित करने वाले लोगों के बीच कर्तव्यों का पृथक्करण। आप अभी भी cross-functional हो सकते हैं, लेकिन आवश्यक स्वतंत्रता को स्पष्ट रखें।
- आप केवल नाम पुनर्गठित कर रहे हैं। टीम के roster पर एक tester रखना जबकि उनकी प्राथमिकताएँ अभी भी एक QA manager से आती हैं cross-functional नहीं।
- संगठन एक अकेली छोटी टीम है। यह आवश्यकता से पहले से cross-functional है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| विभागीय handoffs और उनकी queues हटाता है | एक गृह अनुशासन के बिना विशेषज्ञ अलग-थलग महसूस कर सकते हैं |
| तेज़ प्रतिक्रिया: बनाने वाली टीम परखती और चलाती भी है | दुर्लभ कौशल हर टीम में नहीं रखे जा सकते |
| गुणवत्ता और विश्वसनीयता के लिए अविभाजित ज़िम्मेदारी | communities of practice के बिना टीमों के बीच मानक भटक सकते हैं |
| T-shaped कौशल और साझा समझ को प्रोत्साहित करता है | कुछ लोग अपनी विशेषता के बाहर काम करने का विरोध करते हैं |
| टीमों को कार्यों के नहीं, परिणामों के स्वामी बनने में सक्षम बनाता है | हर विशेषज्ञ का उपयोग काग़ज़ पर कम दिख सकता है |

केंद्रीय तनाव प्रवाह दक्षता और संसाधन दक्षता के बीच है। कार्यात्मक विभाग हर विशेषज्ञ को व्यस्त रखते हैं और उन्हें साथियों के साथ अपना शिल्प गहरा करने देते हैं, जो एक उपयोग report पर कुशल दिखता है। cross-functional टीमें कभी-कभी एक designer या tester को पूरी तरह से कम भारित छोड़ती हैं, लेकिन काम बिना प्रतीक्षा के टीम से गुज़रता है, जो ग्राहक नोटिस करते हैं। टीमों को cross-functional और विशेषज्ञों को chapters या communities of practice के ज़रिए जुड़ा रखकर इसे हल करें, ताकि शिल्प अभी भी टीमों में साझा हो।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **done को done के रूप में परिभाषित करें।** “Done” का मतलब released और observable होना चाहिए, “QA को सौंपा” नहीं। deployment और निगरानी शामिल करने वाली एक [डेफ़िनिशन ऑफ़ डन](../डेफ़िनिशन-ऑफ़-डन/) टीम को पूरे प्रवाह का स्वामी बनने पर मजबूर करती है।
- **टीम को अपनी प्राथमिकताएँ दें।** अगर टीम सदस्य अभी भी कार्यात्मक managers से प्राथमिकताएँ लेते हैं, तो टीम एक बैठक है, एक टीम नहीं।
- **T-shaped कौशल जानबूझकर बढ़ाएँ।** टीम के अंदर परीक्षण, operations, और frontend कौशल फैलाने के लिए [पेयर प्रोग्रामिंग](../पेयर-प्रोग्रामिंग/) और [मॉब प्रोग्रामिंग](../मॉब-प्रोग्रामिंग/) उपयोग करें।
- **tickets नहीं, platforms प्रदान करें।** टीमें operations की स्वामी नहीं हो सकतीं अगर हर वातावरण बदलाव को दूसरे समूह को एक ticket चाहिए। एक [प्लेटफ़ॉर्म टीम](../प्लेटफ़ॉर्म-टीम/) से self-service infrastructure cross-functionality को व्यावहारिक बनाता है।
- **विशेषज्ञों को जुड़ा रखें।** एक [कम्युनिटी ऑफ़ प्रैक्टिस](../कम्युनिटी-ऑफ़-प्रैक्टिस/) testers, designers, और site reliability engineers को टीमों में तकनीकें और मानक साझा करने की एक जगह देता है।
- **नायक पर नज़र रखें।** एक cross-functional टीम जहाँ एक व्यक्ति ही deploy कर सकने वाला एकमात्र है उसने टीम के अंदर एक silo फिर से बनाया है। [हीरो डेवलपर](../हीरो-डेवलपर/) देखें।
- **प्रवाह मापें, उपयोग नहीं।** lead time, deployment आवृत्ति, और बदलाव विफलता दर (*Accelerate* द्वारा लोकप्रिय metrics) दिखाते हैं कि बदलाव ने मदद की या नहीं।

## ज्ञात उपयोग

- स्क्रम cross-functional टीमें माँगता है; Scrum Guide बताती है कि Scrum टीमें cross-functional हैं, हर sprint मूल्य बनाने के लिए आवश्यक सभी कौशलों के साथ।
- एक्सट्रीम प्रोग्रामिंग की “Whole Team” प्रथा ग्राहकों, testers, और programmers को एक टीम में रखती है।
- अमेज़न का “you build it, you run it” सिद्धांत, जिसका वर्णन Werner Vogels ने ACM Queue में 2006 के एक साक्षात्कार में किया, development टीमों को अपनी सर्विसें संचालित करने के लिए ज़िम्मेदार बनाता है।
- हिरोताका ताकेउची और इकुजिरो नोनाका का Honda, Canon, और Fuji-Xerox जैसी कंपनियों में product विकास का 1986 का अध्ययन अतिव्यापी चरणों में काम करने वाली बहुविषयक टीमों का वर्णन करता है, वह पत्र जिसने Scrum को इसका नाम दिया।

## संबंधित पैटर्न

- [टू-पिज़्ज़ा टीम](../टू-पिज़्ज़ा-टीम/): आकार सीमा जो एक cross-functional टीम को अनौपचारिक रूप से समन्वय करने में सक्षम रखती है।
- [फ़ीचर टीम](../फ़ीचर-टीम/): एक cross-functional टीम जो सभी घटकों में भी काम करती है।
- [स्ट्रीम-अलाइन्ड टीम](../स्ट्रीम-अलाइन्ड-टीम/): व्यावसायिक बदलाव के एक प्रवाह से संरेखित एक cross-functional टीम।
- [एनेबलिंग टीम](../एनेबलिंग-टीम/): काम छीनने के बजाय coaching करके दुर्लभ कौशल आपूर्ति करती है।
- [प्लेटफ़ॉर्म टीम](../प्लेटफ़ॉर्म-टीम/): self-service infrastructure प्रदान करती है ताकि टीमें operations की स्वामी बन सकें।
- [डेफ़िनिशन ऑफ़ डन](../डेफ़िनिशन-ऑफ़-डन/): साझा सहमति जो काम को एक कार्यात्मक सीमा पर “done” होने से रोकती है।
- [हीरो डेवलपर](../हीरो-डेवलपर/): वह anti-pattern जिसमें एक cross-functional टीम फिसल सकती है अगर कौशल साझा न हों।
- [कॉनवे का नियम](../कॉनवे-का-नियम/): कार्यात्मक silos परतदार सिस्टम उत्पन्न करते हैं; cross-functional टीमें क्षमता द्वारा कटे सिस्टम उत्पन्न करती हैं।

## संदर्भ और आगे पढ़ने के लिए

- Wikipedia, “Cross-functional team”। <https://en.wikipedia.org/wiki/Cross-functional_team>
- Hirotaka Takeuchi और Ikujiro Nonaka, “The New New Product Development Game”, *Harvard Business Review*, जनवरी 1986।
- Ken Schwaber और Jeff Sutherland, *The Scrum Guide*, 2020। <https://scrumguides.org/scrum-guide.html>
- Kent Beck, Cynthia Andres के साथ, *Extreme Programming Explained: Embrace Change*, दूसरा संस्करण, Addison-Wesley, 2004।
- Nicole Forsgren, Jez Humble, और Gene Kim, *Accelerate: The Science of Lean Software and DevOps*, IT Revolution, 2018। <https://itrevolution.com/product/accelerate/>
- Matthew Skelton और Manuel Pais, *Team Topologies: Organizing Business and Technology Teams for Fast Flow*, IT Revolution, 2019। <https://teamtopologies.com/book>
- Gene Kim, Jez Humble, Patrick Debois, और John Willis, *The DevOps Handbook*, IT Revolution, 2016।
- Jim Gray, “A Conversation with Werner Vogels”, *ACM Queue*, खंड 4, अंक 4, 2006।
