---
title: देर से चल रहे प्रोजेक्ट में लोग जोड़ना
slug: देर-से-चल-रहे-प्रोजेक्ट-में-लोग-जोड़ना
category: anti-patterns
kind: anti-pattern
summary: एक फिसलती software समय-सारणी का उत्तर developers जोड़कर देना, जो आमतौर पर ramp-up, फिर से विभाजन, और संचार लागतों के कारण project को और देर से करता है।
aliases:
  - देर से प्रोजेक्ट में लोग जोड़ना
  - ब्रुक्स का नियम
  - समस्या पर लोग फेंकना
  - Adding People to a Late Project
  - Brooks's law
  - Throwing people at the problem
tags:
  - project-management
  - estimation
  - team-dynamics
  - staffing
related:
  - डेथ-मार्च
  - हीरो-डेवलपर
  - टू-पिज़्ज़ा-टीम
  - कॉनवे-का-नियम
  - टाइमबॉक्सिंग
  - स्ट्रीम-अलाइन्ड-टीम
  - पेयर-प्रोग्रामिंग
  - सेकंड-सिस्टम-इफ़ेक्ट
---
# देर से चल रहे प्रोजेक्ट में लोग जोड़ना

## सारांश

जब एक software project पीछे पड़ता है, प्रतिवर्त developers जोड़ना है। Fred Brooks ने देखा कि यह आमतौर पर उलटा पड़ता है और इसे [Brooks's law](https://en.wikipedia.org/wiki/Brooks%27s_law) के रूप में कहा: “एक देर से software project में जनशक्ति जोड़ना इसे और देर से बनाता है।” नए लोगों को उन लोगों से प्रशिक्षण चाहिए जो पहले से पीछे हैं, काम को फिर से विभाजित करना होता है, और हर अतिरिक्त व्यक्ति संचार पथ जोड़ता है। सुधार दायरा, तिथियाँ, या योजना बदलना है, और लोगों को केवल जल्दी जोड़ना, उस काम के लिए जो वास्तव में विभाजित होता है।

## अन्य नाम

ब्रुक्स का नियम (Brooks's law), *[The Mythical Man-Month](https://en.wikipedia.org/wiki/The_Mythical_Man-Month)* के अध्याय 2 से। अनौपचारिक रूप से: “समस्या पर लोग फेंकना” (throwing people at the problem), “नौ महिलाएँ एक महीने में एक बच्चा नहीं बना सकतीं” (Brooks के इस बिंदु का एक लोकप्रिय भावानुवाद कि कुछ कार्य विभाजित नहीं हो सकते), या “mythical man-month” स्वयं, यानी यह झूठी धारणा कि लोग और महीने अदला-बदली योग्य हैं।

## लक्षण

- **headcount एकमात्र चर्चित लीवर है।** स्थिति बैठक सीधे “हम छह सप्ताह पीछे हैं” से “हम कितने contractors पा सकते हैं?” पर जाती है।
- **नए लोगों के आने के ठीक बाद velocity गिरती है।** मूल टीम अपने दिन प्रश्नों के उत्तर देने, अपरिचित कोड की समीक्षा करने, और डिज़ाइन निर्णय समझाने में बिताती है।
- **काम मनमानी रेखाओं पर विभाजित होता है।** नवागंतुकों को व्यस्त रखने के लिए, ऐसे कार्य काटे जाते हैं जो प्रगति में काम से कसकर जुड़े हैं, इसलिए merges और एकीकरण कठिन होते हैं।
- **बैठकें गुणा होती हैं।** अधिक लोगों का मतलब अधिक stand-ups, उप-टीमों के बीच अधिक syncs, और अधिक स्थिति reporting है।
- **योजना अभी भी रैखिक scaling मानती है।** संशोधित अनुमान शेष प्रयास को नए headcount से विभाजित करता है।

## कारण

- **man-month भ्रांति।** Brooks का केंद्रीय बिंदु: लोग और महीने केवल उस काम के लिए अदला-बदली योग्य हैं जिसे कामगारों के बीच बिना संचार के विभाजित किया जा सके। software अधिकतर ऐसा नहीं है।
- **दबाव में दृश्य कार्रवाई।** लोगों को भर्ती करना या पुन: नियुक्त करना एक निर्णय है जिसे एक manager आज ले सकता है और ऊपर रिपोर्ट कर सकता है। दायरा काटने के लिए हितधारकों के साथ कठिन बातचीत चाहिए।
- **कम आँका ramp-up।** अनुभवी developers को भी एक domain, codebase, toolchain, और टीम परिपाटियाँ सीखने में हफ़्ते लगते हैं इससे पहले कि वे जितना उपभोग करते हैं उससे अधिक उत्पन्न करें।
- **संचार overhead को अनदेखा करना।** *n* लोगों के साथ, संभावित युग्मवार channels की संख्या n(n-1)/2 है। 5 से 10 लोगों पर जाना आपको 10 channels से 45 पर ले जाता है।
- **आशावादी मूल अनुमान।** projects देर से होते हैं क्योंकि अनुमान ग़लत था। वही अनुमान आदतें फिर एक समान रूप से आशावादी पुनर्प्राप्ति योजना उत्पन्न करती हैं, [planning fallacy](https://en.wikipedia.org/wiki/Planning_fallacy) का एक मामला।

## परिणाम

- **project और देर से होता है।** ramp-up के दौरान उत्पादकता गिरती है, और अगर समय-सीमा निकट है, नवागंतुक कभी अपनी onboarding लागत नहीं चुकाते।
- **गुणवत्ता गिरती है।** coupled कोड पर काम करने वाले अपरिचित developers दोष प्रस्तुत करते हैं, और अनुभवी developers mentoring में इतने व्यस्त हैं कि सावधानी से समीक्षा नहीं कर पाते।
- **मूल टीम burn out होती है।** एक साथ सिखाना, समीक्षा करना, और देना मूल टीम को एक [डेथ मार्च](../डेथ-मार्च/) की ओर धकेलता है।
- **नायक निर्भरता बढ़ती है।** सिस्टम को समझने वाले कुछ लोग हर प्रश्न के लिए बाधाएँ बन जाते हैं, [हीरो डेवलपर](../हीरो-डेवलपर/) में वर्णित pattern।
- **फूली संरचना बनी रहती है।** एक संकट के लिए आकार की टीमें बाद में शायद ही कभी सिकुड़ती हैं, और [कॉनवे का नियम](../कॉनवे-का-नियम/) के अनुसार सिस्टम का डिज़ाइन जल्दबाज़ी में बनी उप-टीमों को प्रतिबिंबित करने लगता है।

## उदाहरण

एक delivery manager के पास एक warehouse management release पर बारह सप्ताह बचे हैं और छह सप्ताह की फिसलन है। spreadsheet उत्तर टीम को चार से आठ तक दोगुना करना है। एक सरल model छिपी लागतों को दृश्य बनाता है। यह एक सटीक पूर्वानुमान नहीं है, लेकिन इसका आकार Brooks के तर्क और बाद के अनुकरण अध्ययनों से मेल खाता है।

```typescript
interface TeamPlan {
  veterans: number;          // people already productive on the project
  newcomers: number;         // people added at week 0
  remainingWork: number;     // in veteran-weeks of effort
  rampUpWeeks: number;       // weeks until a newcomer is fully productive
  mentoringCost: number;     // fraction of a veteran's week each newcomer consumes while ramping
  overheadPerChannel: number // fraction of a person-week lost per communication channel
}

export function weeksToFinish(plan: TeamPlan, maxWeeks = 104): number {
  let remaining = plan.remainingWork;
  const people = plan.veterans + plan.newcomers;
  const channels = (people * (people - 1)) / 2;

  for (let week = 1; week <= maxWeeks; week++) {
    const ramp = Math.min(1, week / plan.rampUpWeeks);
    const newcomerOutput = plan.newcomers * ramp;
    const mentoring = plan.newcomers * (1 - ramp) * plan.mentoringCost;
    const overhead = channels * plan.overheadPerChannel;
    const output = Math.max(0, plan.veterans - mentoring + newcomerOutput - overhead);
    remaining -= output;
    if (remaining <= 0) return week;
  }
  return Number.POSITIVE_INFINITY;
}

const base = { veterans: 4, remainingWork: 64, rampUpWeeks: 12, mentoringCost: 0.75, overheadPerChannel: 0.05 };
console.log("Stay at 4:", weeksToFinish({ ...base, newcomers: 0 }));  // 18
console.log("Grow to 8:", weeksToFinish({ ...base, newcomers: 4 }));  // 16, not the 9 the spreadsheet promised
console.log("Grow to 12:", weeksToFinish({ ...base, newcomers: 8 })); // 16: overhead eats the extra people
```

spreadsheet ने वादा किया था कि टीम को दोगुना करना शेष समय को आधा करेगा और release को बारह-सप्ताह की समय-सीमा के अंदर लाएगा। एक जटिल domain पर ramp-up, mentoring, और समन्वय के लिए विश्वसनीय मानों के साथ, दोगुना करना दो सप्ताह बचाता है और फिर भी तिथि चार से चूकता है, और टीम को तिगुना करना कुछ और नहीं बचाता। संख्याओं को थोड़ा बदलें और लाभ ऋणात्मक हो सकता है, जो ठीक एक पहले से देर से project के लिए Brooks का दावा है: समय-सीमा आने पर नवागंतुक अभी भी एक शुद्ध लागत हैं। model उन प्रभावों को भी छोड़ता है जो व्यवहार में चीज़ों को बदतर बनाते हैं, जैसे काम को फिर से विभाजित करने का समय और अपरिचित कोड से अतिरिक्त दोष।

## रीफ़ैक्टर किया गया समाधान

देरी को अनुमान और दायरे के बारे में जानकारी मानें, और उन लीवरों का उपयोग करें जो तुरंत कार्य करते हैं।

1. **ईमानदारी से फिर से अनुमान लगाएँ।** अगर पहले milestones फिसले, तो मानें कि बाक़ी अनुमान उसी तरह आशावादी है; Brooks अपने पुनर्निर्धारण विश्लेषण में ठीक इस मामले से गुज़रते हैं। फिसलन को “पूरा करने” की योजना न बनाएँ।
2. **दायरा काटें या टालें।** शेष features को मूल्य द्वारा रैंक करें और जो फ़िट होती हैं उन्हें ship करें। समय पर एक छोटा release आमतौर पर बाद में एक पूर्ण से अधिक मूल्यवान है।
3. **तिथि खिसकाएँ।** अगर दायरा सिकुड़ नहीं सकता, तो जल्दी कहें और बार-बार फिसलने के बजाय तिथि को एक बार, मार्जिन के साथ, खिसकाएँ।
4. **मौजूदा टीम के लिए बाधाएँ हटाएँ।** ग़ैर-ज़रूरी बैठकें रद्द करें, ध्यान समय की रक्षा करें, और परिचालन व्यवधानों को critical path से हटाएँ।
5. **लोगों को केवल वहाँ जोड़ें जहाँ काम साफ़ विभाजित होता है।** एक स्पष्ट interface के साथ एक आत्मनिर्भर टुकड़ा (एक data migration script, एक reporting export, परीक्षण स्वचालन) थोड़े coupling के साथ एक अनुभवी व्यक्ति को समाहित कर सकता है। जब आप किसी को जोड़ते हैं, [पेयर प्रोग्रामिंग](../पेयर-प्रोग्रामिंग/) के ज़रिए नवागंतुकों को अनुभवी लोगों के साथ जोड़ना ramp-up तेज़ करता है।

दायरा लीवर को ठोस बनाना आसान है:

```typescript
interface Feature { id: string; title: string; effortWeeks: number; value: number; mustHave: boolean }

export function planRelease(features: Feature[], capacityWeeks: number) {
  const ranked = [...features].sort((a, b) =>
    Number(b.mustHave) - Number(a.mustHave) || b.value / b.effortWeeks - a.value / a.effortWeeks);

  const included: Feature[] = [];
  const deferred: Feature[] = [];
  let used = 0;
  for (const feature of ranked) {
    if (used + feature.effortWeeks <= capacityWeeks) { included.push(feature); used += feature.effortWeeks; }
    else deferred.push(feature);
  }
  const missingMustHaves = deferred.filter((f) => f.mustHave).map((f) => f.id);
  return { included, deferred, usedWeeks: used, missingMustHaves };
}

// Usage: 4 people x 12 weeks, minus 20% for meetings and support.
const capacity = 4 * 12 * 0.8;
const release = planRelease([
  { id: "WMS-1", title: "Pick-list generation", effortWeeks: 14, value: 10, mustHave: true },
  { id: "WMS-2", title: "Barcode scanning", effortWeeks: 12, value: 9, mustHave: true },
  { id: "WMS-3", title: "Cycle counting", effortWeeks: 10, value: 6, mustHave: false },
  { id: "WMS-4", title: "Custom label designer", effortWeeks: 16, value: 3, mustHave: false },
  { id: "WMS-5", title: "Returns workflow", effortWeeks: 9, value: 7, mustHave: false },
], capacity);

console.log(release.included.map((f) => f.id), release.deferred.map((f) => f.id), release.missingMustHaves);
```

आउटपुट हितधारकों के साथ बातचीत को एक ठोस आकार देता है: ये features तिथि पर ship होती हैं, ये अगले release में जाती हैं, और कोई must-have जोखिम में नहीं। अगर `missingMustHaves` ख़ाली नहीं है, तो ईमानदार उत्तर एक नई तिथि है, और वह बातचीत सप्ताह ग्यारह के बजाय सप्ताह एक में करना बेहतर है।

Brooks's law की सीमाएँ जानने लायक हैं। Steve McConnell ने इंगित किया है कि एक project में जल्दी, या अच्छी तरह विभाजित होने वाले काम में लोग जोड़ना मदद कर सकता है; नियम एक project में देर से और कसकर coupled काम पर सबसे कठोर काटता है। जो संगठन अच्छी तरह बढ़ते हैं वे एक टीम को फुलाने के बजाय स्पष्ट स्वामित्व वाली पूरी, छोटी टीमें जोड़कर करते हैं, जैसे [टू-पिज़्ज़ा टीम](../टू-पिज़्ज़ा-टीम/) और [स्ट्रीम-अलाइन्ड टीम](../स्ट्रीम-अलाइन्ड-टीम/) के साथ।

## कब उपयोग करें

एक देर से project में लोग जोड़ना एक उचित, जानबूझकर चुनाव हो सकता है जब:

- **जोड़ा गया काम वास्तव में स्वतंत्र है**, जैसे एक अलग डेटा माइग्रेशन या एक नया क्लाइंट जो केवल एक स्थिर एपीआई का उपभोग करता है, और नए लोग उस प्रकार के काम में अनुभवी हैं।
- **नवागंतुक पहले से कोडबेस जानते हैं**, उदाहरण के लिए दूसरी टीम से लौटने वाले इंजीनियर जिन्होंने इसके हिस्से बनाए, इसलिए रैंप-अप छोटा है।
- **समय-सीमा काफ़ी दूर है** कि रैंप-अप लागत मार्जिन के साथ चुकाई जाएगी।
- **बाधा एक संकीर्ण, अच्छी तरह परिभाषित कौशल है** (पहुँच योग्यता ऑडिट, प्रदर्शन प्रोफ़ाइलिंग, एक विशिष्ट डेटाबेस) जिसे एक विशेषज्ञ पूरी टीम के वर्कफ़्लो में शामिल हुए बिना लागू कर सकता है।

## कब उपयोग न करें

- **जब समय-सीमा कुछ हफ़्ते दूर है।** ramp-up समय पर समाप्त नहीं होगा।
- **जब शेष काम कसकर coupled है**, जैसे एकीकरण, एक मूल domain model, या एक cross-cutting refactor।
- **जब टीम पहले से support और बैठकों से अतिभारित है**; नवागंतुक पहले उस भार में जोड़ते हैं।
- **जब वास्तविक समस्या एक अवास्तविक दायरा या अनुमान है।** इसके बजाय उसे ठीक करें।
- **जब एकमात्र विशेषज्ञ पहले से बाधा हैं।** अधिक लोगों का मतलब उन्हीं कुछ लोगों के लिए अधिक प्रश्न है।

## संबंधित पैटर्न

- [डेथ मार्च](../डेथ-मार्च/): असंभव बाधाओं के बावजूद धकेला गया एक project; लोग जोड़ना एक को बचाने का एक सामान्य, विफल प्रयास है।
- [हीरो डेवलपर](../हीरो-डेवलपर/): नए लोगों के साथ देर से projects विशेषज्ञों को और भी केंद्रीय और अतिभारित बनाते हैं।
- [टू-पिज़्ज़ा टीम](../टू-पिज़्ज़ा-टीम/): छोटी टीमें संचार पथों को सीमित करती हैं, वह लागत जिसका Brooks's law वर्णन करता है।
- [स्ट्रीम-अलाइन्ड टीम](../स्ट्रीम-अलाइन्ड-टीम/): एक टीम को बढ़ाने के बजाय स्पष्ट स्वामित्व वाली टीमें जोड़कर scaling।
- [कॉनवे का नियम](../कॉनवे-का-नियम/): जल्दबाज़ी में बनी उप-टीमें उस architecture को आकार देती हैं जिस पर वे काम करती हैं।
- [टाइमबॉक्सिंग](../टाइमबॉक्सिंग/): समय निश्चित करना और दायरा बदलना मुख्य वैकल्पिक लीवर है।
- [पेयर प्रोग्रामिंग](../पेयर-प्रोग्रामिंग/): जब आप किसी को जोड़ते हैं तो onboarding तेज़ करता है।
- [सेकंड-सिस्टम इफ़ेक्ट](../सेकंड-सिस्टम-इफ़ेक्ट/): Brooks की एक और चेतावनी, अक्सर वह कारण जिससे project पहले स्थान पर देर से था।

## संदर्भ और आगे पढ़ने के लिए

- Frederick P. Brooks Jr., *The Mythical Man-Month: Essays on Software Engineering*, Addison-Wesley, 1975; वर्षगाँठ संस्करण, 1995। अध्याय 2, “The Mythical Man-Month”, Brooks's law बताता है; वर्षगाँठ संस्करण इस पर फिर से विचार करता है। <https://en.wikipedia.org/wiki/The_Mythical_Man-Month>
- Wikipedia, “Brooks's law”। <https://en.wikipedia.org/wiki/Brooks%27s_law>
- Steve McConnell, *Rapid Development: Taming Wild Software Schedules*, Microsoft Press, 1996। अपनी क्लासिक ग़लतियों में एक देर से project में लोग जोड़ना सूचीबद्ध करता है।
- Steve McConnell, “Brooks' Law Repealed?”, *IEEE Software*, 1999। चर्चा करता है कि कब लोग जोड़ना मदद कर सकता है और कब नहीं।
- Tarek Abdel-Hamid और Stuart Madnick, *Software Project Dynamics: An Integrated Approach*, Prentice Hall, 1991। staffing और समय-सारणी के system dynamics models, Brooks's law सहित।
- Tom DeMarco और Timothy Lister, *Peopleware: Productive Projects and Teams*, Dorset House, 1987। टीम गठन पर और टीमें अदला-बदली योग्य भाग क्यों नहीं हैं।
- Matthew Skelton और Manuel Pais, *Team Topologies: Organizing Business and Technology Teams for Fast Flow*, IT Revolution, 2019। टीम आकार, संज्ञानात्मक भार, और टीम संरचना के ज़रिए scaling पर। <https://teamtopologies.com/book>
- Wikipedia, “Planning fallacy”। <https://en.wikipedia.org/wiki/Planning_fallacy>
