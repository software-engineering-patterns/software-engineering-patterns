---
title: ट्रंक-आधारित डेवलपमेंट
slug: ट्रंक-आधारित-डेवलपमेंट
category: devops
kind: pattern
summary: सभी developers छोटे बदलावों को कम से कम प्रतिदिन एक साझा branch, trunk, में integrate करते हैं, और लंबे समय तक जीवित branches से बचते हैं, ताकि codebase कभी release योग्य state से दूर न भटके।
aliases:
  - ट्रंक-आधारित विकास
  - ट्रंक-बेस्ड डेवलपमेंट
  - मेनलाइन विकास
  - Trunk-Based Development
  - TBD
  - Mainline Development
tags:
  - devops
  - version-control
  - branching
  - collaboration
related:
  - कंटीन्यूअस-इंटीग्रेशन
  - लंबे-समय-तक-चलने-वाली-फ़ीचर-ब्रांच
  - फ़ीचर-टॉगल
  - ब्रांच-बाय-एब्स्ट्रैक्शन
  - कंटीन्यूअस-डिलीवरी
  - मोनोरेपो
  - डिप्लॉयमेंट-पाइपलाइन
  - कंटीन्यूअस-डिप्लॉयमेंट
---
# ट्रंक-आधारित डेवलपमेंट

## सारांश

Trunk-Based Development एक source control branching मॉडल है जिसमें हर developer एक अकेली साझा branch (trunk, अक्सर `main` कहलाती) में दिन में कम से कम एक बार commit करता है, या तो सीधे या बहुत अल्पकालिक branches के ज़रिए जो घंटों जीती हैं, हफ़्तों नहीं। अधूरा काम कोड में छिपा होता है, branches में नहीं। releases trunk से आती हैं, या इससे काटी गई release branches से जो केवल cherry-pick किए सुधार पाती हैं।

## अन्य नाम

टीबीडी (TBD), मेनलाइन विकास (Mainline Development)। कुछ टीमें trunk को “main”, “master”, या “mainline” कहती हैं; नाम मायने नहीं रखता, केवल यह कि ठीक एक branch है जिसमें सब integrate करते हैं।

## उद्देश्य

समानांतर लंबे समय तक जीवित branches से आने वाले merge दर्द, छिपे टकरावों, और विलंबित feedback को समाप्त करें, हर किसी के काम को इतिहास की एक पंक्ति पर रखकर जो निरंतर build, परखी, और release योग्य है।

## समस्या

एक payments टीम एक लोकप्रिय branching workflow उपयोग करती है: हर सुविधा को अपनी branch मिलती है, एक `develop` branch समाप्त सुविधाएँ इकट्ठा करती है, और `release` branches उन्हें `main` में merge करने से पहले स्थिर करती हैं। एक developer एक नया payout schedule जोड़ने के लिए एक branch शुरू करता है। समीक्षा टिप्पणियों, एक छुट्टी, और एक दायरा बदलाव के बाद, branch चार हफ़्ते पुरानी है और `develop` से 180 commits पीछे है।

इस बीच, एक दूसरे developer ने ledger module को refactor किया है जिस पर payout कोड निर्भर है। merge 23 conflicts उत्पन्न करता है। कुछ पाठ्य और आसान हैं। दूसरे अर्थगत हैं: कोड साफ़ merge होता है, compile होता है, और चुपचाप एक पुराना rounding नियम उपयोग करता है। release के एक हफ़्ते बाद एक reconciliation report प्रति लेनदेन कुछ पैसों से ग़लत होने तक किसी को यह नहीं दिखता।

टीम वैसे प्रतिक्रिया करती है जैसे टीमें आमतौर पर करती हैं: वे releases से पहले एक “merge freeze” निर्धारित करते हैं, refactoring से बचते हैं क्योंकि यह हर किसी की branches पर conflicts पैदा करता है, और merging के आसपास और प्रक्रिया जोड़ते हैं। उन प्रतिक्रियाओं में से हर एक branches को लंबा जीवित बनाती है, जो अगले merge को बदतर बनाता है। Fowler का branching patterns लेख इसे integration भय कहता है, और [लंबे समय तक चलने वाली फ़ीचर ब्रांच](../लंबे-समय-तक-चलने-वाली-फ़ीचर-ब्रांच/) प्रविष्टि इसे एक anti-pattern के रूप में वर्णित करती है।

## संदर्भ और प्रभावी कारक

- **विचलन चक्रवृद्धि होता है।** एक [merge](https://en.wikipedia.org/wiki/Merge_(version_control)) की लागत दोनों ओर बदलावों की संख्या और अलग रहने के समय के साथ बढ़ती है।
- **अर्थगत टकराव Git के लिए अदृश्य हैं।** दो बदलाव एक पाठ्य टकराव के बिना merge हो सकते हैं और फिर भी एक-दूसरे की धारणाएँ तोड़ सकते हैं।
- **refactoring को एक साझा codebase चाहिए।** कोड का नाम बदलना या पुनर्गठन एक branch पर सस्ता और दस में महँगा है।
- **developers अधूरा काम commit करना चाहते हैं।** छोटे commits अच्छी प्रथा हैं, लेकिन आधी-बनी सुविधाएँ उपयोगकर्ताओं के सामने उजागर नहीं हो सकतीं।
- **code review में समय लगता है।** समीक्षकों को बदलाव देखने होते हैं, और समीक्षा की प्रतीक्षा branches के पुराने होने का एक सामान्य कारण है।
- **releases को स्थिरता चाहिए।** कभी-कभी आपको प्रगति में बाक़ी सब कुछ ship किए बिना एक सुधार ship करना होता है।

## समाधान

trunk को एकमात्र जगह बनाएँ जहाँ integration होता है, और इसे release योग्य रखें।

- **एक साझा branch।** सब trunk में integrate करते हैं। कोई लंबी जीवित `develop` या प्रति-टीम integration branch नहीं।
- **कम से कम प्रतिदिन integrate करें।** सीधे trunk में commit करें (छोटी टीमों में सामान्य, अक्सर pair programming के साथ) या अल्पकालिक feature branches उपयोग करें जो अधिकतम एक या दो दिन चलती हैं, जल्दी समीक्षित और merge की जाती हैं।
- **छोटे बदलाव।** काम को टुकड़ों में तोड़ें जिनमें से हर एक सुरक्षित रूप से merge हो सके, भले ही एक सुविधा कुल मिलाकर हफ़्ते ले।
- **अधूरे काम को कोड में छिपाएँ, branches में नहीं।** अधूरी सुविधाओं को उपयोगकर्ताओं के लिए बंद रखने के लिए एक [फ़ीचर टॉगल](../फ़ीचर-टॉगल/) उपयोग करें, और एक interface के पीछे एक बड़े घटक को क्रमिक रूप से बदलने के लिए [ब्रांच बाय एब्स्ट्रैक्शन](../ब्रांच-बाय-एब्स्ट्रैक्शन/)।
- **trunk को हरा रखें।** हर commit [कंटीन्यूअस इंटीग्रेशन](../कंटीन्यूअस-इंटीग्रेशन/) build चलाता है, और एक टूटा trunk तुरंत ठीक या revert किया जाता है।
- **trunk से release करें।** या तो trunk builds सीधे deploy करें, या अंतिम क्षण में एक release branch काटें और इस पर केवल cherry-pick किए सुधार लागू करें। सुधार पहले trunk पर उतरते हैं, फिर release branch पर cherry-pick होते हैं, कभी उल्टा नहीं।

प्रतिभागी हैं:

- **Trunk**: विकास की अकेली साझा पंक्ति।
- **Short-lived feature branches**: वैकल्पिक, एक developer या जोड़ी के लिए निजी, एक या दो दिन में merge।
- **Release branches**: वैकल्पिक, trunk से काटी, केवल सुधार पाती हैं, release सेवानिवृत्त होने के बाद हटाई जाती हैं।
- **CI build**: trunk पर हर बदलाव सत्यापित करता है।
- **Toggles और abstractions**: कोड-में तंत्र जो अधूरा काम छिपाने के लिए branches को बदलते हैं।

## संरचना

```mermaid
gitGraph
    commit id: "orders: add field"
    branch fix-rounding
    commit id: "fix rounding"
    checkout main
    merge fix-rounding
    commit id: "payouts: schedule (toggle off)"
    commit id: "ledger: extract interface"
    branch release-2026.12
    commit id: "cherry-pick hotfix"
    checkout main
    commit id: "payouts: weekly option"
    commit id: "ledger: new impl behind interface"
```

trunk (`main`) सबसे छोटे commits पाता है। `fix-rounding` जैसी एक अल्पकालिक branch कुछ घंटों के लिए मौजूद रहती है, समीक्षित होती है, और वापस merge होती है। payout सुविधा कई दिनों में कई commits के रूप में आती है, सभी trunk पर, इसके toggle के पूर्ण होने तक बंद रहते हुए। ज़रूरत पर एक release branch काटी जाती है और केवल एक cherry-pick किया सुधार पाती है जो पहले trunk पर commit हुआ था। किसी भी बिंदु पर विकास की दो पंक्तियाँ लंबे समय तक अलग नहीं भटकतीं।

## उदाहरण

Trunk-Based Development अधिकतर एक आदत है, लेकिन कोड की कुछ पंक्तियाँ इसे ईमानदार रखने में मदद करती हैं। पहला टुकड़ा एक जाँच है जो हर pull request पर CI में चलती है और उन branches को अस्वीकार करती है जो बहुत लंबे समय तक जीवित रहीं या trunk से बहुत दूर भटकीं। यह सादे Git commands उपयोग करती है, इसलिए यह किसी भी hosting सर्विस के साथ काम करती है।

```typescript
// scripts/check-branch-freshness.ts
import { execFileSync } from "node:child_process";

const MAX_AGE_HOURS = 48;
const MAX_BEHIND = 50;
const MAX_CHANGED_LINES = 400;

function git(...args: string[]): string {
  return execFileSync("git", args, { encoding: "utf8" }).trim();
}

interface BranchReport {
  ageHours: number;
  behind: number;
  changedLines: number;
}

function inspect(trunk: string): BranchReport {
  const mergeBase = git("merge-base", "HEAD", trunk);
  const firstCommitTime = git("log", "--format=%ct", "--reverse", `${mergeBase}..HEAD`).split("\n")[0];
  const ageHours = firstCommitTime ? (Date.now() / 1000 - Number(firstCommitTime)) / 3600 : 0;
  const behind = Number(git("rev-list", "--count", `HEAD..${trunk}`));
  const shortstat = git("diff", "--shortstat", `${mergeBase}...HEAD`);
  const changedLines = [...shortstat.matchAll(/(\d+) (?:insertion|deletion)/g)]
    .reduce((sum, m) => sum + Number(m[1]), 0);
  return { ageHours, behind, changedLines };
}

const trunk = process.env.TRUNK_REF ?? "origin/main";
git("fetch", "origin", "main");
const report = inspect(trunk);
const problems: string[] = [];

if (report.ageHours > MAX_AGE_HOURS) {
  problems.push(`branch is ${report.ageHours.toFixed(0)} h old (limit ${MAX_AGE_HOURS} h): merge what is done, toggle off the rest`);
}
if (report.behind > MAX_BEHIND) {
  problems.push(`branch is ${report.behind} commits behind the trunk: rebase and rerun the build`);
}
if (report.changedLines > MAX_CHANGED_LINES) {
  problems.push(`${report.changedLines} changed lines (limit ${MAX_CHANGED_LINES}): split into smaller changes`);
}

console.log(report);
if (problems.length > 0) {
  console.error(problems.map((p) => `- ${p}`).join("\n"));
  process.exitCode = 1;
}
```

दूसरा टुकड़ा दिखाता है कि हफ़्ते लेने वाला काम फिर भी trunk पर प्रतिदिन कैसे उतरता है। payout scheduling सुविधा क्रमिक रूप से बनाई जाती है। नया कोड पथ हर deployment में ship होता है, लेकिन यह merchants के लिए केवल तब चलता है जब इसका toggle चालू हो, और सुविधा पूर्ण होने तक पुराना पथ default रहता है।

```typescript
// src/payouts/payout-planner.ts
export interface Merchant {
  id: string;
  country: string;
  balanceCents: number;
}

export interface PayoutPlan {
  merchantId: string;
  dates: string[]; // ISO dates
}

export interface Toggles {
  isEnabled(name: "payouts.flexible-schedule", context: { merchantId: string }): boolean;
}

// Old behavior: daily payouts. Kept intact until the new schedule is finished.
function dailyPlan(merchant: Merchant, from: Date, days: number): PayoutPlan {
  const dates = Array.from({ length: days }, (_, i) =>
    new Date(from.getTime() + i * 86_400_000).toISOString().slice(0, 10),
  );
  return { merchantId: merchant.id, dates };
}

// New behavior, landing on the trunk in small commits. Weekly works today; monthly comes next week.
function flexiblePlan(merchant: Merchant, from: Date, days: number, cadence: "daily" | "weekly"): PayoutPlan {
  if (cadence === "daily") return dailyPlan(merchant, from, days);
  const dates: string[] = [];
  for (let i = 0; i < days; i++) {
    const day = new Date(from.getTime() + i * 86_400_000);
    if (day.getUTCDay() === 1) dates.push(day.toISOString().slice(0, 10)); // Mondays
  }
  return { merchantId: merchant.id, dates };
}

export function planPayouts(
  merchant: Merchant,
  preferredCadence: "daily" | "weekly",
  toggles: Toggles,
  from = new Date(),
  days = 28,
): PayoutPlan {
  return toggles.isEnabled("payouts.flexible-schedule", { merchantId: merchant.id })
    ? flexiblePlan(merchant, from, days, preferredCadence)
    : dailyPlan(merchant, from, days);
}
```

दोनों पथ हर commit पर compile, type-check, और परखे जाते हैं। जब ledger टीम `Merchant` को refactor करती है, वे एक ही commit में दोनों पथ अद्यतन करते हैं, और कोई एक महीने बाद एक टकराव नहीं खोजता।

## कब उपयोग करें

- एक टीम (या कई टीमें) एक ही codebase पर काम करती है और दर्दनाक, देर से merges के लिए भुगतान करना बंद करना चाहती है।
- आप [कंटीन्यूअस इंटीग्रेशन](../कंटीन्यूअस-इंटीग्रेशन/) और [कंटीन्यूअस डिलीवरी](../कंटीन्यूअस-डिलीवरी/) का अभ्यास करते हैं या अपनाना चाहते हैं। एक branch में दैनिक integration वह है जो उन्हें संभव बनाता है।
- बड़े refactorings आज अवरुद्ध हैं क्योंकि वे हर किसी की खुली branches से टकराएँगे।
- आपके पास एक विश्वसनीय स्वचालित test suite है, या बना सकते हैं, जो हर commit पर चलता है।
- सर्विसें जो एक समय में एक संस्करण से deploy होती हैं, जहाँ विकास की समानांतर पंक्तियाँ बनाए रखने का कोई कारण नहीं।

## कब उपयोग न करें

- open source projects जो उन लोगों से योगदान स्वीकार करते हैं जिन्हें आप नहीं जानते और जिनके साथ प्रतिदिन समन्वय नहीं कर सकते। maintainers के कार्यक्रम पर समीक्षित forks और pull requests बेहतर फिट हैं, हालाँकि pull requests को छोटा रखना फिर भी मदद करता है।
- जब आपको लंबे समय तक कई released संस्करण समानांतर में बनाए रखने हों (उदाहरण के लिए, संस्करण 4, 5, और 6 पर ग्राहकों वाला एक on-premises product)। नए काम के लिए आप फिर भी एक trunk चाहते हैं, लेकिन लंबी जीवित रखरखाव branches एक वास्तविक आवश्यकता हैं।
- स्वचालित tests के बिना टीमें। सत्यापन के बिना एक साझा branch में commit करना टूटन तुरंत फैलाता है; पहले test सुरक्षा जाल बनाएँ।
- अत्यधिक विनियमित संदर्भ जहाँ नीति माँगती है कि हर बदलाव साझा branch तक पहुँचने से पहले एक धीमी, औपचारिक समीक्षा पास करे। उस समीक्षा के साथ अल्पकालिक branches फिर भी काम कर सकती हैं, लेकिन केवल अगर समीक्षा उन्हें छोटा रखने के लिए पर्याप्त तेज़ हो।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| merge conflicts छोटे रहते हैं और उन्हें पैदा करने वाले व्यक्ति द्वारा सुलझाए जाते हैं | एक तेज़, विश्वसनीय CI build चाहिए; एक टूटा trunk सबको रोकता है |
| अर्थगत टकराव release समय पर नहीं, एक दिन में सामने आते हैं | अधूरे काम को toggles या abstractions से छिपाना होगा, जो कोड और अनुशासन जोड़ता है |
| codebase में refactoring सस्ता रहता है | branches को छोटा रखने के लिए तेज़ code review, या pairing, चाहिए |
| continuous delivery और बार-बार releases सक्षम करता है | अलग-थलग branches के आदी developers को शुरू में यह असुविधाजनक लग सकता है |
| कोड अभी क्या है इसके लिए सत्य का एक स्पष्ट स्रोत | बहुत देर तक छोड़े toggles अपना ही technical debt बन जाते हैं |

केंद्रीय तनाव व्यक्तिगत अलगाव और टीम integration के बीच है। branches उन पर काम करने वाले व्यक्ति को सुरक्षित लगती हैं, लेकिन सुरक्षा उधार है: कोई merge समय पर इसे ब्याज सहित चुकाता है। Trunk-Based Development उधार लेने से मना करता है। यह हर developer से लगातार छोटे बदलाव integrate करने और अधूरे काम को कोड में प्रबंधित करने को कहता है, जो हर दिन थोड़ा खर्च करता है और देर से merges की बड़ी, अप्रत्याशित लागतों से बचाता है। DORA शोध के अनुसार, यह उन क्षमताओं में से भी एक है जो उच्चतर software delivery प्रदर्शन की भविष्यवाणी करती हैं।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **इसे Continuous Integration से अलग करें।** Trunk-Based Development branching मॉडल है; CI हर integration को build और test करने की प्रथा है। आपको दोनों चाहिए: CI के बिना एक trunk अराजकता है, और लंबी जीवित branches पर CI निरंतर नहीं।
- **समीक्षा तेज़ बनाएँ।** छोटे pull requests मिनटों में समीक्षित होते हैं। एक समीक्षा turnaround लक्ष्य पर सहमत हों, या pair और mob program करें ताकि कोड लिखे जाते समय समीक्षा हो।
- **व्यस्त repositories पर merge queues उपयोग करें।** जब प्रति घंटे कई बदलाव merge होते हैं, एक merge queue हर बदलाव को नवीनतम trunk के विरुद्ध परखता है और trunk को हरा रखता है।
- **toggles साफ़ करें।** हर release toggle को एक स्वामी और एक हटाने की तिथि चाहिए, वरना codebase एक अलग प्रकार की मृत branches से भर जाता है।
- **release branches देर से काटें, अगर काटें तो।** अगर आपको उनकी ज़रूरत है, तो उन्हें release के क़रीब काटें और पहले trunk पर bugs ठीक करें। कभी एक release branch को वापस merge न करें।
- **[मोनोरेपो](../मोनोरेपो/) के साथ जोड़ें** जब कई सर्विसें या libraries एक साथ बदलती हैं; सब कुछ के लिए एक trunk cross-cutting बदलावों को atomic बनाता है।
- **branch आयु और आकार ट्रैक करें।** ऊपर की ताज़गी जाँच एक तरीक़ा है। संख्याओं को दृश्य बनाना नियमों से अधिक आदतें बदलता है।

## ज्ञात उपयोग

- गूगल अपने लगभग सारे कोड को एक बड़े repository में एक अकेले trunk पर विकसित करता है, जैसा Potvin और Levenberg (2016) और *Software Engineering at Google* में वर्णित है।
- फ़ेसबुक (अब Meta) ने “Rapid release at massive scale” (2017) में बार-बार pushes के साथ एक अकेले trunk पर अपने web विकास का वर्णन किया है।
- पॉल हैमंट की trunkbaseddevelopment.com मॉडल और इसके इतिहास के विवरण इकट्ठा करती है, बड़ी कंपनियों में इसके उपयोग सहित।
- डोरा शोध कार्यक्रम trunk-based development को एक क्षमता के रूप में सूचीबद्ध करता है जो software delivery प्रदर्शन चलाती है।

## संबंधित पैटर्न

- [कंटीन्यूअस इंटीग्रेशन](../कंटीन्यूअस-इंटीग्रेशन/): सत्यापन प्रथा जो एक साझा trunk को सुरक्षित बनाती है।
- [लंबे समय तक चलने वाली फ़ीचर ब्रांच](../लंबे-समय-तक-चलने-वाली-फ़ीचर-ब्रांच/): वह anti-pattern जिसे Trunk-Based Development बदलता है।
- [फ़ीचर टॉगल](../फ़ीचर-टॉगल/): trunk पर अधूरी सुविधाएँ छिपाता है।
- [ब्रांच बाय एब्स्ट्रैक्शन](../ब्रांच-बाय-एब्स्ट्रैक्शन/): बड़े प्रतिस्थापनों को trunk पर छोटे चरणों में होने देता है।
- [कंटीन्यूअस डिलीवरी](../कंटीन्यूअस-डिलीवरी/): एक trunk पर निर्भर है जो हमेशा release योग्य है।
- [कंटीन्यूअस डिप्लॉयमेंट](../कंटीन्यूअस-डिप्लॉयमेंट/): हर हरे trunk commit को स्वचालित रूप से deploy करता है।
- [डिप्लॉयमेंट पाइपलाइन](../डिप्लॉयमेंट-पाइपलाइन/): हर trunk commit को production की ओर ले जाती है।
- [मोनोरेपो](../मोनोरेपो/): एक repository, अक्सर एक trunk के साथ जोड़ा।

## संदर्भ और आगे पढ़ने के लिए

- Paul Hammant और योगदानकर्ता, “Trunk Based Development”। <https://trunkbaseddevelopment.com/>
- Paul Hammant और योगदानकर्ता, “Short-Lived Feature Branches”, trunkbaseddevelopment.com। <https://trunkbaseddevelopment.com/short-lived-feature-branches/>
- Martin Fowler, “Patterns for Managing Source Code Branches”, martinfowler.com, 2020। <https://martinfowler.com/articles/branching-patterns.html>
- Martin Fowler, “FeatureBranch”, martinfowler.com। <https://martinfowler.com/bliki/FeatureBranch.html>
- DORA, “Capabilities: Trunk-based development”। <https://dora.dev/capabilities/trunk-based-development/>
- Nicole Forsgren, Jez Humble, और Gene Kim, *Accelerate: The Science of Lean Software and DevOps*, IT Revolution, 2018। <https://itrevolution.com/product/accelerate/>
- Rachel Potvin और Josh Levenberg, “Why Google Stores Billions of Lines of Code in a Single Repository”, *Communications of the ACM*, खंड 59, अंक 7, 2016।
- Jez Humble और David Farley, *Continuous Delivery: Reliable Software Releases through Build, Test, and Deployment Automation*, Addison-Wesley, 2010, अध्याय 14, “Advanced Version Control”। <https://www.informit.com/store/continuous-delivery-reliable-software-releases-through-9780321601919>
- Wikipedia, “Branching (version control)”, जो trunk-based development को शामिल करता है। <https://en.wikipedia.org/wiki/Branching_(version_control)>
