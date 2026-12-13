---
title: टिकाऊ गति
slug: टिकाऊ-गति
category: organizational
kind: pattern
summary: उस गति से योजना बनाएँ और काम करें जिसे टीम अनिश्चित काल तक बनाए रख सके, नियमित overtime को इसका समाधान मानने के बजाय एक योजना समस्या का संकेत मानते हुए।
aliases:
  - स्थायी गति
  - टिकाऊ गति
  - 40-घंटे का सप्ताह
  - ऊर्जावान काम
  - स्थिर गति
  - Sustainable Pace
  - 40-hour week
  - Energized work
  - Constant pace
tags:
  - agile
  - extreme-programming
  - planning
  - team-health
related:
  - डेथ-मार्च
  - हीरो-डेवलपर
  - वर्क-इन-प्रोग्रेस-सीमा
  - टाइमबॉक्सिंग
  - रेट्रोस्पेक्टिव
  - देर-से-चल-रहे-प्रोजेक्ट-में-लोग-जोड़ना
  - डेवलपर-एक्सपीरियंस-सर्वे
  - एरर-बजट
---
# टिकाऊ गति

## सारांश

स्थायी गति का मतलब है कि टीम केवल उस काम के लिए प्रतिबद्ध होती है जिसे वह सामान्य कार्य घंटों में, सप्ताह दर सप्ताह, समाप्त कर सकती है, और लंबे घंटों को एक अपवाद मानती है जिसकी जाँच होनी चाहिए, खींचने के लिए एक lever नहीं। थके लोग अधिक bugs लिखते हैं, बदतर निर्णय लेते हैं, और अंततः चले जाते हैं, इसलिए सबसे तेज़ दीर्घकालिक गति एक स्थिर गति है। प्रथा Extreme Programming से आती है, जहाँ यह “40-घंटे के सप्ताह” के रूप में शुरू हुई।

## अन्य नाम

40-घंटे का सप्ताह (40-hour week, *Extreme Programming Explained* के पहले संस्करण में मूल नाम); ऊर्जावान काम (energized work, दूसरे संस्करण का नाम); स्थिर गति (constant pace, Agile Manifesto के सिद्धांतों से)।

## उद्देश्य

एक टीम के वितरण को अगली समय-सीमा के बजाय महीनों और वर्षों में अधिकतम करें, कार्यभार को उन सीमाओं के भीतर रखकर जो लोगों को स्पष्ट रूप से सोचने, सीखने, आराम करने, और रुकने देती हैं।

## समस्या

एक fintech टीम press को घोषित launch तारीख़ से तीन सप्ताह दूर है। backlog जितना फ़िट होता है उससे दोगुना है। निदेशक “एक अंतिम धक्का” माँगते हैं: launch तक शाम और एक सप्ताहांत दिन। पहले सप्ताह, output दृश्यमान रूप से बढ़ता है। दूसरे सप्ताह, दोष दर चढ़ती है; एक migration script रात 11 बजे ग़लत database के विरुद्ध चलाई जाती है और पूर्ववत करने में एक दिन खर्च करती है। तीसरे सप्ताह, लोग चिड़चिड़े हैं, code reviews rubber stamps बन जाती हैं, और दो engineers बीमार हैं। टीम समय पर ship करती है, ज्ञात bugs की एक लंबी सूची और shortcuts से भरे एक codebase के साथ।

launch के बाद, “अस्थायी” crunch समाप्त नहीं होता, क्योंकि bugs और shortcuts को अब ठीक करने की ज़रूरत है जबकि अगली सुविधा पहले से वादा की गई है। छह महीनों के भीतर, दो सबसे अनुभवी engineers चले गए हैं। उनके प्रतिस्थापनों को उत्पादक बनने के लिए महीने चाहिए। एक वर्ष बाद टीम का throughput धक्के से पहले से कम है, और कोई दोनों को नहीं जोड़ता।

जाल यह है कि overtime एक दृश्यमान अल्पकालिक लाभ और एक अदृश्य दीर्घकालिक हानि उत्पन्न करता है। managers इस सप्ताह अधिक घंटे और अधिक commits देखते हैं। वे दोष, फिर से काम, खोया ज्ञान, और नौकरी छोड़ना नहीं देखते जो बाद में आते हैं, अन्य कारणों को श्रेय दिए जाते हुए।

## संदर्भ और प्रभावी कारक

- **समय-सीमाएँ वास्तविक हैं।** कुछ तारीख़ें (एक नियामक बदलाव, एक व्यापार मेला, एक अनुबंध) हिल नहीं सकतीं, और टीमों को उन्हें पूरा करने का कोई तरीका चाहिए।
- **घंटे output नहीं हैं।** ज्ञान कार्य एकाग्रता और निर्णय पर निर्भर है, दोनों लोगों के नोटिस करने से बहुत पहले थकान से घटते हैं।
- **overtime योजना त्रुटियाँ छिपाता है।** अगर योजना केवल 60-घंटे के सप्ताहों के साथ काम करती है, तो योजना ग़लत है, और overtime किसी को पता लगाने से रोकता है।
- **प्रभाव विलंबित हैं।** दोष, [technical debt](https://en.wikipedia.org/wiki/Technical_debt), और प्रस्थान उन लंबे घंटों के सप्ताहों या महीनों बाद दिखते हैं जिन्होंने उनका कारण बना।
- **वीरता पुरस्कृत होती है।** संगठन अक्सर उस व्यक्ति की प्रशंसा करते हैं जो outage ठीक करने के लिए पूरी रात जागा, जो हर किसी को सिखाता है कि थकावट को महत्व दिया जाता है।
- **व्यक्ति भिन्न हैं।** देखभालकर्ता, स्वास्थ्य स्थितियों वाले लोग, और अन्य समय क्षेत्रों के लोग एक हमेशा-चालू संस्कृति के लिए ऊँची क़ीमत चुकाते हैं।

## समाधान

सामान्य कार्य घंटों को योजना बाधा बनाएँ, और इसे स्पष्ट प्रथाओं से संरक्षित करें:

- **आशा नहीं, मापी क्षमता तक योजना बनाएँ।** कितने के लिए प्रतिबद्ध होना है यह तय करने के लिए टीम के वास्तविक हाल के throughput (velocity, या प्रति सप्ताह पूर्ण मदें) का उपयोग करें। बाधाओं, support, और सीखने के लिए गुंजाइश छोड़ें। सैद्धांतिक घंटों के 100% तक योजना बनाना overtime की गारंटी देता है।
- **नींद नहीं, दायरा काटें।** जब काम फ़िट न हो, दायरे या तारीख़ पर बातचीत करें। product स्वामी backlog को फिर से क्रमबद्ध करता है ताकि सबसे मूल्यवान काम पहले हो, और समय-सीमा पर जो बचा है वह सबसे कम मूल्यवान है।
- **एक सप्ताह overtime की अनुमति दें, दो कभी नहीं।** *Extreme Programming Explained* के पहले संस्करण में Beck का नियम था कि आप एक सप्ताह overtime काम कर सकते हैं, लेकिन लगातार दूसरा सप्ताह एक ऐसी समस्या का संकेत है जिसे overtime हल नहीं करेगा।
- **चालू काम सीमित करें।** एक [वर्क-इन-प्रोग्रेस सीमा](../वर्क-इन-प्रोग्रेस-सीमा/) टीम को जितना समाप्त कर सकती है उससे अधिक शुरू करने से रोकती है, जो हर किसी के स्थायी रूप से व्यस्त होने और कुछ भी done न होने का सबसे सामान्य मार्ग है।
- **अतिभार को दृश्यमान बनाएँ।** टीम-स्तरीय संकेत (घंटों के बाद के pages, सप्ताहांत deploys, पुनरावृत्ति से पुनरावृत्ति तक आगे ले जाया गया काम) ट्रैक करें और उन पर [रेट्रोस्पेक्टिव](../रेट्रोस्पेक्टिव/) में चर्चा करें।
- **भार फैलाएँ।** on-call निष्पक्ष रूप से घुमाएँ, ज्ञान के अकेले बिंदुओं से बचें, और एक [हीरो डेवलपर](../हीरो-डेवलपर/) को हर आपातकाल सोखने न दें।

प्रतिभागी हैं:

- **टीम**: जो समाप्त कर सकती है उसके लिए प्रतिबद्ध होती है और अतिभारित होने पर चेतावनी देती है।
- **product स्वामी या manager**: दायरे और तारीख़ के लाभ-हानि का स्वामी है, और टीम को उसके बिना की गई प्रतिबद्धताओं से बचाता है।
- **नेतृत्व**: संस्कृति निर्धारित करता है। अगर नेता वीरता की प्रशंसा करते हैं और आधी रात को messages भेजते हैं, तो कोई नीति टिकेगी नहीं।
- **संकेत**: वह data जो गति को दृश्यमान बनाता है, टीम स्तर पर एकत्रित।

स्थायी गति धीरे काम करने या समय-सीमाओं से बचने के समान नहीं है। स्थायी गति पर एक टीम दिन के दौरान केंद्रित और तेज़ है; यह बस आज व्यस्त दिखने के लिए कल की ऊर्जा उधार नहीं लेती।

## संरचना

```mermaid
flowchart TD
    Throughput[Measured throughput] --> Plan[Plan iteration to capacity with slack]
    Plan --> Work[Work in normal hours with WIP limits]
    Work --> Signals[Team-level signals: after-hours work, carry-over, pages]
    Signals --> Check{Overload this iteration?}
    Check -->|no| Throughput
    Check -->|yes, first time| Retro[Name it in the retrospective]
    Retro --> Adjust[Cut scope, move date, fix causes]
    Adjust --> Throughput
    Check -->|yes, two in a row| Escalate[Escalate: the plan is wrong]
    Escalate --> Adjust
```

योजना उससे शुरू होती है जो टीम ने वास्तव में वितरित किया है, न कि जो वह चाहती है कि वितरित कर सके। पुनरावृत्ति के दौरान, टीम चालू काम पर सीमाओं के साथ सामान्य घंटे काम करती है। अंत में, टीम-स्तरीय संकेत दिखाते हैं कि गति टिकी या नहीं। एक अतिभारित पुनरावृत्ति नोट की जाती है और इसके कारणों पर चर्चा होती है; लगातार दो का मतलब है कि योजना या प्रतिबद्धताएँ ग़लत हैं, और सुधार एक दायरा या तारीख़ बदलाव है, अधिक घंटे नहीं।

## उदाहरण

कोड एक टीम को आराम नहीं करा सकता, लेकिन यह योजना को ईमानदार और अतिभार को दृश्यमान बना सकता है। पहला module मापे throughput को स्पष्ट गुंजाइश के साथ एक क्षमता-आधारित प्रतिबद्धता में बदलता है। दूसरा उन घटनाओं से टीम-स्तरीय अतिभार संकेत गणना करता है जिन्हें टीम पहले से दर्ज करती है, जैसे pages, deploys, और commits, व्यक्तियों को अलग किए बिना।

```typescript
export interface IterationHistory {
  iteration: number;
  committedPoints: number;
  completedPoints: number;
}

export interface CapacityPlan {
  forecastPoints: number;
  commitPoints: number;
  slackPoints: number;
  note: string;
}

export function planCapacity(
  history: IterationHistory[],
  availabilityRatio: number, // e.g. 0.8 when one of five people is on vacation
  slackRatio = 0.2,          // reserved for support, interruptions, and learning
): CapacityPlan {
  const recent = history.slice(-4);
  if (recent.length === 0) throw new Error("Need at least one completed iteration to plan");

  const completed = recent.map((h) => h.completedPoints).sort((a, b) => a - b);
  const median = completed.length % 2 === 1
    ? completed[(completed.length - 1) / 2]
    : (completed[completed.length / 2 - 1] + completed[completed.length / 2]) / 2;

  const forecast = median * availabilityRatio;
  const commit = Math.floor(forecast * (1 - slackRatio));
  const overcommitted = recent.filter((h) => h.completedPoints < h.committedPoints * 0.8).length;

  return {
    forecastPoints: Math.round(forecast),
    commitPoints: commit,
    slackPoints: Math.round(forecast) - commit,
    note: overcommitted >= 2
      ? `Carried over more than 20% in ${overcommitted} of the last ${recent.length} iterations: commit less, not longer hours`
      : "Commitment is within recent capacity",
  };
}
```

दूसरा भाग टीम के सहमत घंटों के बाहर हो रहे काम को देखता है। यह टीम के समय क्षेत्र में हर घटना का स्थानीय समय उपयोग करता है और केवल योग रिपोर्ट करता है:

```typescript
export interface WorkEvent {
  kind: "page" | "deploy" | "commit";
  at: Date;
}

export interface WorkingHours {
  timeZone: string;   // IANA name, e.g. "America/Chicago"
  startHour: number;  // inclusive, local time
  endHour: number;    // exclusive, local time
  workdays: number[]; // 1 = Monday ... 7 = Sunday
}

const WEEKDAY: Record<string, number> = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 };

function isOutsideHours(at: Date, hours: WorkingHours): boolean {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: hours.timeZone,
    weekday: "short",
    hour: "numeric",
    hourCycle: "h23",
  }).formatToParts(at);
  const weekday = WEEKDAY[parts.find((p) => p.type === "weekday")?.value ?? ""];
  const hour = Number(parts.find((p) => p.type === "hour")?.value);
  return !hours.workdays.includes(weekday) || hour < hours.startHour || hour >= hours.endHour;
}

export function overloadSignals(events: WorkEvent[], hours: WorkingHours) {
  const byKind = new Map<WorkEvent["kind"], { total: number; outside: number }>();
  for (const e of events) {
    const entry = byKind.get(e.kind) ?? { total: 0, outside: 0 };
    entry.total++;
    if (isOutsideHours(e.at, hours)) entry.outside++;
    byKind.set(e.kind, entry);
  }
  return [...byKind].map(([kind, { total, outside }]) => ({
    kind,
    total,
    outsideHoursShare: total === 0 ? 0 : Math.round((outside / total) * 100) / 100,
  }));
}
```

पुनरावृत्ति योजना और retrospective में, टीम दोनों को देखती है:

```typescript
const plan = planCapacity(
  [
    { iteration: 21, committedPoints: 40, completedPoints: 31 },
    { iteration: 22, committedPoints: 38, completedPoints: 29 },
    { iteration: 23, committedPoints: 34, completedPoints: 32 },
    { iteration: 24, committedPoints: 36, completedPoints: 30 },
  ],
  0.8,
);
console.log(plan);
// { forecastPoints: 24, commitPoints: 19, slackPoints: 5,
//   note: "Carried over more than 20% in 2 of the last 4 iterations: commit less, not longer hours" }

const signals = overloadSignals(
  [
    { kind: "page", at: new Date("2026-03-10T07:45:00Z") },  // 02:45 local
    { kind: "page", at: new Date("2026-03-10T15:10:00Z") },  // 10:10 local
    { kind: "deploy", at: new Date("2026-03-14T17:00:00Z") }, // Saturday
    { kind: "deploy", at: new Date("2026-03-12T16:30:00Z") },
  ],
  { timeZone: "America/Chicago", startHour: 9, endHour: 18, workdays: [1, 2, 3, 4, 5] },
);
console.log(signals);
// [ { kind: "page", total: 2, outsideHoursShare: 0.5 },
//   { kind: "deploy", total: 2, outsideHoursShare: 0.5 } ]
```

योजना जानबूझकर असहज है: टीम 36 से 40 points के लिए प्रतिबद्ध होती रही है और लगभग 30 समाप्त करती है, और एक व्यक्ति के दूर होने पर ईमानदार प्रतिबद्धता 19 है। अंतर वह overtime है जिसे पुरानी योजना चुपचाप मान रही थी। आधे pages का रात में आना ठीक करने के लिए एक विश्वसनीयता समस्या है, शायद एक [एरर बजट](../एरर-बजट/) नीति को कसकर, जीवन का एक तथ्य नहीं।

इस तरह के संकेतों का सावधानी से उपयोग करें। टीम स्तर पर एकत्रित करें, उन्हें पहले टीम के साथ साझा करें, और उन्हें कभी व्यक्तियों को रैंक करने के लिए उपयोग न करें। जिस क्षण वे एक निगरानी उपकरण बनते हैं, लोग उनके इर्द-गिर्द रास्ता बनाएँगे, और आप data और भरोसा दोनों खो देंगे।

## कब उपयोग करें

- हमेशा, कुछ सप्ताहों से अधिक एक साथ काम करने की अपेक्षा वाली किसी भी टीम के लिए default के रूप में।
- जब एक टीम नियमित रूप से एक पुनरावृत्ति से अगली तक अधूरा काम आगे ले जाती है।
- जब दोष दरें, incidents, या नौकरी छोड़ना बढ़ रहे हैं और कोई नहीं बता सकता क्यों।
- जब योजना टीम के बाहर के लोगों द्वारा की जाती है और निश्चित दायरे और निश्चित तारीख़ के रूप में सौंपी जाती है।
- जब on-call या support भार असमान है और कुछ लोग इसका अधिकांश सोखते हैं।

## कब उपयोग न करें

- सिद्धांत छोड़ने का कोई मामला नहीं, लेकिन एक छोटे, जानबूझकर अपवाद के लिए संकीर्ण मामले हैं: एक वास्तविक आपातकाल जैसे एक सुरक्षा उल्लंघन या एक production outage, दिनों तक संभाला गया, उसके बाद पुनर्प्राप्ति समय।
- एक वास्तव में निश्चित, बाहरी समय-सीमा जो व्यवसाय के लिए मायने रखती है एक सप्ताह के अतिरिक्त प्रयास को उचित ठहरा सकती है, टीम द्वारा चुनी गई और दायरा पहले से हड्डी तक काटा गया। अगर इसे उससे अधिक चाहिए, तो योजना विफल हो गई है, और overtime इसे नहीं बचाएगा।
- इसे उस पर एक छत के रूप में लागू न करें जिसे प्रेरित व्यक्ति अपने समय में सीखना या खोजना चुन सकते हैं; लक्ष्य टीम की कार्य लय की रक्षा करना है, निजी उत्साह की निगरानी नहीं।
- इसे प्रतिबद्धताओं से बचने या तात्कालिकता को अनदेखा करने के कारण के रूप में उपयोग न करें। एक स्थायी गति एक स्थिर, तेज़ गति है, धीमी नहीं।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| कम दोषों और कम फिर से काम के ज़रिए उच्च दीर्घकालिक throughput | अल्पकालिक output overtime की तुलना में कम दिखता है |
| कम नौकरी छोड़ना ज्ञान और टीम एकजुटता संरक्षित करता है | शक्तिशाली हितधारकों को “नहीं”, या “उस तारीख़ तक नहीं”, कहना पड़ता है |
| स्पष्ट सोच बेहतर डिज़ाइन और परिचालन निर्णयों की ओर ले जाती है | ईमानदार माप चाहिए, जिसका कुछ संगठन विरोध करते हैं |
| अतिभार एक छिपी लागत के बजाय एक दृश्यमान योजना संकेत बनता है | घंटे गिनने वाले पर्यवेक्षकों को गुंजाइश आलस्य जैसी दिख सकती है |
| देखभाल या स्वास्थ्य बाधाओं वाले लोगों के लिए अधिक समावेशी | कुछ संकटों को वास्तव में अतिरिक्त प्रयास का एक विस्फोट चाहिए |

केंद्रीय तनाव दृश्यमान अल्पकालिक output और अदृश्य दीर्घकालिक क्षमता के बीच है। overtime आकर्षक है क्योंकि इसके लाभ इस सप्ताह दिखते हैं और इसकी लागतें अगली तिमाही, अन्य लोगों के budgets में दिखती हैं। स्थायी गति managers से विलंबित सबूत पर भरोसा करने को कहती है: कम दोष दरें, स्थिर वितरण, और रुकने वाले लोग। सरल टीम-स्तरीय मापों से उस सबूत को दृश्यमान बनाएँ, और “बस इस एक बार” के हर अनुरोध को घंटों के बारे में नहीं, दायरे के बारे में एक प्रश्न मानें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **data से प्रतिबद्ध हों।** हाल के पूर्ण काम से योजना बनाएँ, उपलब्धता के लिए समायोजित, गुंजाइश घटाकर। अगर हितधारक की तारीख़ फ़िट नहीं होती, संख्याएँ दिखाएँ और दायरे पर बातचीत करें।
- **सारा काम गिनें।** support, on-call, साक्षात्कार, और बैठकें क्षमता उपभोग करती हैं। केवल सुविधा काम गिनने वाली योजनाएँ हमेशा अति-प्रतिबद्ध होती हैं।
- **[डेथ मार्च](../डेथ-मार्च/) पर नज़र रखें।** एक project जिसकी योजना शुरू से निरंतर overtime मानती है एक death march है, और देर से लोग जोड़ना आमतौर पर इसे बदतर बनाता है ([देर से चल रहे प्रोजेक्ट में लोग जोड़ना](../देर-से-चल-रहे-प्रोजेक्ट-में-लोग-जोड़ना/))।
- **[टाइमबॉक्सिंग](../टाइमबॉक्सिंग/) उपयोग करें।** परिवर्तनीय दायरे के साथ निश्चित पुनरावृत्तियाँ दायरे की बातचीत को जल्दी मजबूर करती हैं।
- **वीरता को एक गंध बनाएँ।** जब कोई रात 2 बजे दिन बचाता है, उन्हें धन्यवाद दें, फिर [रेट्रोस्पेक्टिव](../रेट्रोस्पेक्टिव/) में पूछें कि सिस्टम को बचाने की ज़रूरत क्यों पड़ी।
- **टीम का सर्वेक्षण करें।** एक आवधिक [डेवलपर एक्सपीरियंस सर्वे](../डेवलपर-एक्सपीरियंस-सर्वे/) थकान और निराशा पकड़ता है जिन्हें metrics चूक जाते हैं।
- **पुनर्प्राप्ति की रक्षा करें।** एक अपरिहार्य crunch के बाद, स्पष्ट रूप से समय वापस दें। एक टीम जो कभी पुनर्प्राप्त नहीं होती दीर्घकालिक [occupational burnout](https://en.wikipedia.org/wiki/Occupational_burnout) में भटक जाती है।

## ज्ञात उपयोग

- एक्सट्रीम प्रोग्रामिंग ने 40-घंटे के सप्ताह को अपनी बारह मूल प्रथाओं में से एक बनाया और बाद में इसे ऊर्जावान काम के रूप में फिर से प्रस्तुत किया।
- एजाइल घोषणापत्र के सिद्धांत कहते हैं कि agile प्रक्रियाएँ स्थायी विकास को बढ़ावा देती हैं और प्रायोजकों, developers, और users को अनिश्चित काल तक एक स्थिर गति बनाए रखने में सक्षम होना चाहिए।
- वीडियो गेम उद्योग का “crunch” का लंबा इतिहास, press में और [Wikipedia](https://en.wikipedia.org/wiki/Crunch_(video_games)) पर व्यापक रूप से प्रलेखित, एक चेतावनी भरे प्रति-उदाहरण के रूप में कार्य करता है।
- डोरा अनुसंधान कार्यक्रम, *Accelerate* में सारांशित, रिपोर्ट करता है कि उच्च वितरण प्रदर्शन से जुड़ी प्रथाएँ कम थकान से भी जुड़ी हैं।

## संबंधित पैटर्न

- [डेथ मार्च](../डेथ-मार्च/): निरंतर overtime के इर्द-गिर्द एक project की योजना बनाने का anti-pattern।
- [हीरो डेवलपर](../हीरो-डेवलपर/): वह anti-pattern जिसमें एक व्यक्ति के लंबे घंटे प्रणालीगत समस्याएँ छिपाते हैं।
- [वर्क-इन-प्रोग्रेस सीमा](../वर्क-इन-प्रोग्रेस-सीमा/): समवर्ती काम सीमित करती है ताकि टीम उछालने के बजाय समाप्त करे।
- [टाइमबॉक्सिंग](../टाइमबॉक्सिंग/): समय तय करती है और दायरा बदलती है, स्थायी योजना का मूल कदम।
- [रेट्रोस्पेक्टिव](../रेट्रोस्पेक्टिव/): जहाँ टीम नियमित रूप से जाँचती है कि इसकी गति टिक रही है या नहीं।
- [देर से चल रहे प्रोजेक्ट में लोग जोड़ना](../देर-से-चल-रहे-प्रोजेक्ट-में-लोग-जोड़ना/): एक अति-प्रतिबद्ध योजना का दूसरा लुभावना गैर-समाधान।
- [एरर बजट](../एरर-बजट/): परिचालन श्रम और paging भार सीमित करता है, overtime का एक सामान्य छिपा स्रोत।
- [डेवलपर एक्सपीरियंस सर्वे](../डेवलपर-एक्सपीरियंस-सर्वे/): थकान और घर्षण को सीधे मापता है।

## संदर्भ और आगे पढ़ने के लिए

- Kent Beck, *Extreme Programming Explained: Embrace Change*, Addison-Wesley, 1999। 40-घंटे के सप्ताह की प्रथा प्रस्तुत करती है।
- Kent Beck और Cynthia Andres, *Extreme Programming Explained: Embrace Change*, दूसरा संस्करण, Addison-Wesley, 2004। इसे ऊर्जावान काम के रूप में फिर से प्रस्तुत करती है।
- Kent Beck और अन्य, “Principles behind the Agile Manifesto”, 2001। <https://agilemanifesto.org/principles.html>
- Tom DeMarco और Timothy Lister, *Peopleware: Productive Projects and Teams*, तीसरा संस्करण, Addison-Wesley, 2013।
- Tom DeMarco, *Slack: Getting Past Burnout, Busywork, and the Myth of Total Efficiency*, Broadway Books, 2001।
- Edward Yourdon, *Death March*, दूसरा संस्करण, Prentice Hall, 2003।
- Nicole Forsgren, Jez Humble, और Gene Kim, *Accelerate: The Science of Lean Software and DevOps*, IT Revolution, 2018। <https://itrevolution.com/product/accelerate/>
- Wikipedia, “Extreme programming practices”। <https://en.wikipedia.org/wiki/Extreme_programming_practices>
