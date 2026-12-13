---
title: टेस्ट-ड्रिवन डेवलपमेंट
slug: टेस्ट-ड्रिवन-डेवलपमेंट
category: testing
kind: pattern
summary: कोड से पहले एक छोटा विफल test लिखें जो उसे पास कराता है, फिर डिज़ाइन साफ़ करें, छोटे दोहराए चक्रों में।
aliases:
  - टेस्ट-ड्रिवन डेवलपमेंट
  - परीक्षण-चालित विकास
  - टीडीडी
  - टेस्ट-फ़र्स्ट डेवलपमेंट
  - रेड-ग्रीन-रीफ़ैक्टर
  - Test-Driven Development
  - TDD
  - Test-First Development
  - Red-Green-Refactor
tags:
  - test-first
  - design
  - refactoring
  - extreme-programming
related:
  - बिहेवियर-ड्रिवन-डेवलपमेंट
  - टेस्ट-पिरामिड
  - अरेंज-एक्ट-असर्ट
  - टेस्ट-डबल
  - म्यूटेशन-टेस्टिंग
  - कैरेक्टराइज़ेशन-टेस्ट
  - इसे-सरल-रखें
  - कंटीन्यूअस-इंटीग्रेशन
---
# टेस्ट-ड्रिवन डेवलपमेंट

## सारांश

test-driven development (TDD) कोड लिखने का एक तरीक़ा है जिसमें आप व्यवहार के अगले टुकड़े के लिए एक छोटा स्वचालित test लिखते हैं, इसे विफल होते देखते हैं, इसे पास कराने के लिए बस पर्याप्त कोड लिखते हैं, और फिर डिज़ाइन सुधारते हैं जबकि सभी tests हरे रहते हैं। आप यह चक्र हर कुछ मिनटों में दोहराते हैं। tests एक उप-उत्पाद हैं; मुख्य उत्पाद इसके उपयोग से आकार पाया डिज़ाइन और इसे बदलते रहने का आत्मविश्वास हैं।

## अन्य नाम

टीडीडी (TDD)। टेस्ट-फ़र्स्ट डेवलपमेंट या test-first programming, [Extreme Programming](https://en.wikipedia.org/wiki/Extreme_programming) का पुराना नाम। रेड-ग्रीन-रीफ़ैक्टर (Red-green-refactor), चक्र की लय के नाम पर।

## उद्देश्य

कोड के डिज़ाइन को बाहर से चलाएँ, एक बार में एक ठोस उदाहरण, ताकि व्यवहार का हर टुकड़ा मौजूद होने से पहले एक test द्वारा निर्दिष्ट हो और कोड को किसी भी क्षण सुरक्षित रूप से [refactor](https://en.wikipedia.org/wiki/Code_refactoring) किया जा सके।

## समस्या

एक उपकरण किराया कंपनी में एक developer से late fees लागू करने को कहा जाता है: एक 30-मिनट grace period, फिर हर शुरू हुए घंटे के लिए $5, प्रति दिन $40 पर सीमित। developer पूरा फ़ंक्शन एक बार में लिखता है, दिनों और घंटों के लिए नेस्टेड शर्तों के साथ लगभग चालीस पंक्तियाँ, और फिर बाद में कुछ tests लिखता है। tests पहले run पर पास होते हैं, जो अच्छा लगता है और कम सिद्ध करता है: कोड के बाद लिखे tests इसकी पुष्टि करने की प्रवृत्ति रखते हैं कि कोड क्या करता है न कि इसे क्या करना चाहिए। दो सप्ताह बाद एक ग्राहक जिसने एक pressure washer ठीक 24 घंटे देर से लौटाया उससे $40 और शून्य मिनटों के एक “शुरू हुए घंटे” के लिए $5 लिए जाते हैं। इसे ठीक करना तनावपूर्ण है, क्योंकि फ़ंक्शन पढ़ना कठिन है और कोई निश्चित नहीं कि tests इसकी किन शाखाओं का अभ्यास करते हैं।

गहरी समस्याएँ डिज़ाइन और प्रतिक्रिया हैं। tests से पहले लिखे कोड में अक्सर छिपी निर्भरताएँ होती हैं (यह system clock पढ़ता है, यह डेटाबेस से बात करता है), जो इसे परखना ही अटपटा बनाती हैं। और एक developer जो runs के बीच चालीस पंक्तियाँ लिखता है एक साथ चालीस पंक्तियों पर प्रतिक्रिया पाता है, जो हर ग़लती को खोजना महँगा बनाता है।

## संदर्भ और प्रभावी कारक

- **दूरी के साथ प्रतिक्रिया महँगी होती जाती है।** ग़लती करने के सेकंडों बाद मिली ग़लती की लागत सेकंड है; अगले सप्ताह मिली की लागत एक दोपहर है।
- **बाद में लिखे tests पक्षपाती हैं।** वे यह encode करने की प्रवृत्ति रखते हैं कि कोड संयोग से क्या करता है, इसके bugs सहित।
- **परखने योग्यता और अच्छा डिज़ाइन ओवरलैप करते हैं।** एक test से बुलाने में आसान कोड में आमतौर पर स्पष्ट इनपुट, कम छिपी निर्भरताएँ, और एक स्पष्ट उद्देश्य होता है।
- **refactoring को एक सुरक्षा जाल चाहिए।** तेज़ tests के बिना, लोग कोड सुधारना बंद कर देते हैं क्योंकि हर बदलाव एक जुआ है।
- **छोटे कदम धीमे लगते हैं।** पहले test लिखना, और इसे पास कराने के लिए सबसे सरल कोड, प्रति घंटा पंक्तियाँ मापने वाले किसी को भी overhead जैसा दिखता है।
- **सब कुछ पहले से निर्दिष्ट करने योग्य नहीं।** खोजपूर्ण spikes, UI layout, और फेंकने योग्य scripts tests के लाभ देने के लिए बहुत तेज़ी से बदलते हैं।

## समाधान

तीन चरणों वाले एक कसे loop में काम करें, जिसका वर्णन Kent Beck ने *Test-Driven Development: By Example* में किया:

1. **Red।** उस अगले व्यवहार के टुकड़े के लिए एक छोटा test लिखें जो आप चाहते हैं। इसे चलाएँ और विफल होते देखें। एक test जिसे आपने कभी विफल होते नहीं देखा शायद कुछ भी नहीं परख रहा।
2. **Green।** सबसे सरल कोड लिखें जो test को पास कराए। उत्तर को hard-code करना अनुमत है; अगला test आपको सामान्यीकरण के लिए बाध्य करेगा।
3. **Refactor।** सभी tests हरे होने के साथ, production और test दोनों कोड का डिज़ाइन सुधारें: दोहराव हटाएँ, चीज़ों को अच्छे नाम दें, फ़ंक्शन निकालें। हर बदलाव के बाद tests चलाएँ।

Beck का बाद का सारांश, “Canon TDD”, loop से पहले एक चरण जोड़ता है: उन परिदृश्यों की एक **test सूची** रखें जिन्हें आप कवर करने की अपेक्षा करते हैं, एक चुनें, और सीखते हुए सूची अद्यतन करें। प्रतिभागी हैं:

- **Test सूची**: उदाहरणों की एक चलती कार्य-सूची, ऐसे क्रमबद्ध कि हर एक एक छोटे, स्पष्ट कदम के लिए बाध्य करे।
- **Test**: एक executable उदाहरण, आमतौर पर [अरेंज-एक्ट-असर्ट](../अरेंज-एक्ट-असर्ट/) रूप में, ठीक एक कारण से विफल होने के लिए पर्याप्त छोटा।
- **Production कोड**: केवल एक विफल test के जवाब में बढ़ता है।
- **Test runner**: पूरा suite सेकंडों में चलाता है, ताकि आप इसे हर बदलाव के बाद चला सकें।

दो तकनीकें green चरण को आसान बनाती हैं। *Fake it*: एक स्थिरांक लौटाएँ जो test को पास कराए। *Triangulate*: एक दूसरा उदाहरण जोड़ें जिसे स्थिरांक संतुष्ट नहीं कर सकता, जो वास्तविक तर्क के लिए बाध्य करता है। जब कार्यान्वयन स्पष्ट हो, तो बस इसे लिखें।

## संरचना

```mermaid
stateDiagram-v2
    [*] --> PickTest: choose next item from test list
    PickTest --> Red: write a failing test
    Red --> Green: write the simplest code to pass
    Green --> Refactor: all tests pass
    Refactor --> Refactor: improve design, tests stay green
    Refactor --> PickTest: list not empty
    Refactor --> [*]: list empty
```

loop के हर चक्कर में मिनट लगते हैं। आप कभी भी हरे से एक छोटे कदम से अधिक दूर नहीं होते, इसलिए जब कुछ अप्रत्याशित रूप से टूटता है, तो कारण आपकी लिखी अंतिम कुछ पंक्तियों में है। refactoring लगातार होती है, छोटी चालों में, एक डरावने “cleanup sprint” के बजाय।

## उदाहरण

यहाँ TDD के साथ बना late-fee फ़ंक्शन है। शुरुआत में test सूची:

- समय पर लौटाया: कोई शुल्क नहीं।
- 30-मिनट grace period के भीतर लौटाया: कोई शुल्क नहीं।
- 31 मिनट देर: एक शुरू हुआ घंटा, $5।
- 2 घंटे 10 मिनट देर: तीन शुरू हुए घंटे, $15।
- 9 घंटे देर: दिन के लिए $40 पर सीमित।
- 30 घंटे देर: एक पूरा दिन और छह घंटे, $70।
- ठीक 24 घंटे देर: $40, बिना अतिरिक्त घंटे के।

**चक्र 1, red।** पहला test जान-बूझकर तुच्छ है; यह फ़ंक्शन का नाम और signature तय करता है।

```typescript
// test/late-fee.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { lateFeeCents } from "../src/late-fee.js";

const due = new Date("2026-03-02T17:00:00Z");
const minutesAfterDue = (minutes: number) => new Date(due.getTime() + minutes * 60_000);

test("no fee when returned on time", () => {
  assert.equal(lateFeeCents(due, due), 0);
});
```

**चक्र 1, green।** `export function lateFeeCents(dueAt: Date, returnedAt: Date): number { return 0; }` पास होता है, और grace-period test बिना बदलावों के पास होता है, जो ठीक है: यह एक नियम दस्तावेज़ित करता है।

**चक्र 2 और 3।** 31-मिनट test विफल होता है। एक grace जाँच के बाद `return 500` के साथ इसे fake करना पास होता है। 2h10m test triangulate करता है और वास्तविक अंकगणित के लिए बाध्य करता है:

```typescript
// src/late-fee.ts, after cycle 3
export function lateFeeCents(dueAt: Date, returnedAt: Date): number {
  const lateMs = returnedAt.getTime() - dueAt.getTime();
  if (lateMs <= 30 * 60_000) return 0;
  return Math.ceil(lateMs / 3_600_000) * 500;
}
```

**Refactor।** magic numbers व्यावसायिक नियम हैं जिन्हें rental desk store के अनुसार समायोजित करना चाहता है, इसलिए refactoring चरण उन्हें नाम देता है और उन्हें एक default के साथ एक नीति parameter में बदलता है। सभी tests हरे रहते हैं।

**चक्र 4 से 6।** 9-घंटे test विफल होता है (कोड $45 लेता है) और एक सीमा जोड़ता है। 30-घंटे test विफल होता है (सीमा पूरी अवधि पर लागू होती है) और अवधि को पूरे दिनों और एक आंशिक दिन में बाँटने के लिए बाध्य करता है। ठीक-24-घंटे test उस डिज़ाइन के साथ तुरंत पास होता है, जो पुष्टि करता है कि समस्या कथन का bug नहीं हो सकता। यहाँ अंतिम कोड है:

```typescript
// src/late-fee.ts
const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

export interface LateFeePolicy {
  graceMinutes: number;
  hourlyFeeCents: number;
  dailyCapCents: number;
}

export const STANDARD_POLICY: LateFeePolicy = {
  graceMinutes: 30,
  hourlyFeeCents: 500,
  dailyCapCents: 4_000,
};

export function lateFeeCents(
  dueAt: Date,
  returnedAt: Date,
  policy: LateFeePolicy = STANDARD_POLICY,
): number {
  const lateMs = returnedAt.getTime() - dueAt.getTime();
  if (lateMs <= policy.graceMinutes * MINUTE_MS) return 0;

  const fullDays = Math.floor(lateMs / DAY_MS);
  const startedHours = Math.ceil((lateMs % DAY_MS) / HOUR_MS);
  const partialDayFee = Math.min(startedHours * policy.hourlyFeeCents, policy.dailyCapCents);
  return fullDays * policy.dailyCapCents + partialDayFee;
}
```

और इसे चलाने वाले tests, हर एक अपने चक्र में जोड़ा गया:

```typescript
test("no fee within the grace period", () => {
  assert.equal(lateFeeCents(due, minutesAfterDue(30)), 0);
});

test("charges one started hour just after the grace period", () => {
  assert.equal(lateFeeCents(due, minutesAfterDue(31)), 500);
});

test("charges every started hour", () => {
  assert.equal(lateFeeCents(due, minutesAfterDue(130)), 1_500);
});

test("caps the fee for a single day", () => {
  assert.equal(lateFeeCents(due, minutesAfterDue(9 * 60)), 4_000);
});

test("charges full days at the cap plus started hours", () => {
  assert.equal(lateFeeCents(due, minutesAfterDue(30 * 60)), 7_000);
});

test("exactly one day late is one capped day", () => {
  assert.equal(lateFeeCents(due, minutesAfterDue(24 * 60)), 4_000);
});

test("stores can configure their own policy", () => {
  const generous = { graceMinutes: 120, hourlyFeeCents: 300, dailyCapCents: 2_000 };
  assert.equal(lateFeeCents(due, minutesAfterDue(119), generous), 0);
  assert.equal(lateFeeCents(due, minutesAfterDue(121), generous), 900);
});
```

tests द्वारा लगाए डिज़ाइन दबाव पर ध्यान दें। क्योंकि पहले test को फ़ंक्शन को सीधे बुलाना था, फ़ंक्शन clock पढ़ने के बजाय `returnedAt` को एक parameter के रूप में लेता है, जो हर test को नियतात्मक रखता है। क्योंकि refactoring चरण तब हुआ जब कोड छोटा था, नीति किसी के पूछने से पहले डेटा बन गई, और अंतिम फ़ंक्शन अपरीक्षित चालीस-पंक्ति मूल से छोटा है।

## कब उपयोग करें

- स्पष्ट नियमों और किनारे मामलों वाला व्यावसायिक तर्क: pricing, scheduling, पात्रता, गणनाएँ, state machines।
- एक bug ठीक करना: पहले एक विफल test लिखें जो इसे दोहराता है, फिर इसे ठीक करें, और bug चुपचाप वापस नहीं आ सकता।
- एक नए module का interface डिज़ाइन करना, जब आप चाहते हैं कि callers की ज़रूरतें इसे आकार दें।
- ऐसा कोड जिसके अक्सर बदलने की आप अपेक्षा करते हैं, जहाँ एक तेज़ सुरक्षा जाल कई गुना अपनी क़ीमत चुकाता है।
- जोड़ी या ensemble programming, जहाँ test सूची और red-green लय एक समूह को संरेखित रखते हैं।

## कब उपयोग न करें

- खोजपूर्ण spikes जिनका उद्देश्य यह सीखना है कि कुछ संभव है या नहीं। spike फेंक दें और वास्तविक संस्करण को test-drive करें।
- दृश्य layout और styling, जहाँ “सही उत्तर” आँख से आँका जाता है। दृश्य snapshot उपकरण या मानव समीक्षा बेहतर फिट हैं।
- एक framework या बाहरी सिस्टम पर पतला glue जिसका अपना कोई तर्क नहीं; एक integration test अधिक ईमानदार जाँच है।
- अपरीक्षित legacy कोड जिसे आपको आज बदलना है: वर्तमान व्यवहार पकड़ने के लिए [कैरेक्टराइज़ेशन टेस्ट](../कैरेक्टराइज़ेशन-टेस्ट/) runs से शुरू करें, फिर नए हिस्सों को test-drive करें।
- एक अनुष्ठान के रूप में। अगर tests हर निजी method को दर्पण करते हैं और हर refactoring पर टूटते हैं, तो आप कार्यान्वयन परख रहे हैं, व्यवहार नहीं चला रहे।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| हर छोटे बदलाव पर तेज़, सटीक प्रतिक्रिया | पहले धीमा लगता है; लाभ बाद में आता है |
| एक दुष्प्रभाव के रूप में एक पूर्ण regression suite उत्पन्न करता है | कार्यान्वयन विवरणों से जुड़े tests refactoring पर बोझ बन जाते हैं |
| छोटे, असंबद्ध, स्पष्ट रूप से parameterized डिज़ाइनों को प्रोत्साहित करता है | mocks का अत्यधिक उपयोग एक ऐसा डिज़ाइन उत्पन्न कर सकता है जो केवल tests के लिए मौजूद है |
| refactoring को नियमित और सुरक्षित बनाता है | कदम छोटे रखने के लिए अनुशासन और अभ्यास चाहिए |
| tests चलाने योग्य उदाहरणों के साथ व्यवहार दस्तावेज़ित करते हैं | स्वयं सुनिश्चित नहीं करता कि आपने उपयोगकर्ताओं के लिए सही चीज़ बनाई |

केंद्रीय तनाव अल्पकालिक गति और दीर्घकालिक परिवर्तनशीलता के बीच है। TDD हर कदम पर थोड़ा समय ख़र्च करता है ताकि बाद के बदलाव सस्ते हों; अगर कोड कभी नहीं बदलेगा, तो वह निवेश बर्बाद है। एक दूसरा तनाव अभ्यास के अंदर रहता है: tests को regressions पकड़ने के लिए व्यवहार को पर्याप्त दृढ़ता से स्थिर करना चाहिए, फिर भी refactoring का विरोध न करने के लिए पर्याप्त ढीले होने चाहिए। Kent Beck, Martin Fowler, और David Heinemeier Hansson के बीच 2014 की “Is TDD Dead?” बातचीतें इसका एक अच्छा दौरा हैं कि वह संतुलन कहाँ ग़लत होता है, विशेष रूप से भारी mocking के ज़रिए।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **suite को तेज़ रखें।** अगर unit tests कुछ सेकंड से अधिक लेते हैं, तो चक्र टूट जाता है। I/O को उनसे बाहर रखें; [टेस्ट पिरामिड](../टेस्ट-पिरामिड/) देखें।
- **सार्वजनिक interfaces के ज़रिए व्यवहार परखें।** निजी helpers बुलाने वाले tests refactoring का विरोध करते हैं।
- **एक school जान-बूझकर चुनें।** “classicist” या Detroit शैली जहाँ व्यावहारिक हो वास्तविक सहयोगी उपयोग करती है और state जाँचती है। “mockist” या London शैली, Freeman और Pryce की *Growing Object-Oriented Software, Guided by Tests* में वर्णित, बाहर से अंदर काम करती है और interfaces खोजने के लिए हर सहयोगी के लिए एक [टेस्ट डबल](../टेस्ट-डबल/) उपयोग करती है। दोनों काम करती हैं; बिना सोचे उन्हें मिलाना नहीं।
- **test कोड को भी refactor करें।** दोहराया setup builders और helpers बनता है; अस्पष्ट assertions नामित बनते हैं।
- **green पर commit करें।** हर चक्र के बाद छोटे commits एक ग़लत मोड़ से पीछे हटना आसान बनाते हैं।
- **कभी-कभी अपने tests जाँचें।** [म्यूटेशन टेस्टिंग](../म्यूटेशन-टेस्टिंग/) दिखाता है कि क्या tests कोड को उतना बाँधते हैं जितना आप सोचते हैं। TDD कोड आमतौर पर अच्छा score करता है, क्योंकि हर पंक्ति एक test पास करने के लिए मौजूद है।
- **BDD से अलग करें।** [बिहेवियर-ड्रिवन डेवलपमेंट](../बिहेवियर-ड्रिवन-डेवलपमेंट/) TDD से विकसित हुआ; यह शब्दावली को “tests” से “व्यवहार” में बदलता है और उदाहरणों पर व्यावसायिक हितधारकों के साथ सहयोग जोड़ता है। TDD एक प्रोग्रामर की डिज़ाइन तकनीक है; BDD क्या बनाना है इस पर सहमत होने का एक टीम का तरीक़ा है।

## ज्ञात उपयोग

- केंट बेक ने 1990 के दशक के अंत में Extreme Programming के ज़रिए अभ्यास को लोकप्रिय बनाया और 2002 में मानक पुस्तक लिखी।
- एक्सयूनिट frameworks का परिवार (SUnit, JUnit, NUnit, और उनके वंशज, Node के अंतर्निहित `node:test` सहित) TDD के साथ बढ़ा।
- स्टीव फ़्रीमैन और नैट प्राइस ने London में वर्षों के अभ्यास पर बना एक बाहर-से-अंदर, mock-चालित रूपांतर वर्णित किया।
- कई टीमें TDD मुख्य रूप से bug ठीक करने के लिए उपयोग करती हैं: हर दोष को इसके सुधार से पहले एक विफल test मिलता है, भले ही नई सुविधाएँ test-driven न हों।

## संबंधित पैटर्न

- [बिहेवियर-ड्रिवन डेवलपमेंट](../बिहेवियर-ड्रिवन-डेवलपमेंट/): व्यवहार और व्यवसाय के साथ साझा भाषा पर केंद्रित TDD का एक विकास।
- [टेस्ट पिरामिड](../टेस्ट-पिरामिड/): TDD स्वाभाविक रूप से इसके चौड़े आधार को तेज़ unit tests से भरता है।
- [अरेंज-एक्ट-असर्ट](../अरेंज-एक्ट-असर्ट/): red चरण में लिखे हर test का सामान्य आकार।
- [टेस्ट डबल](../टेस्ट-डबल/): परीक्षण के तहत इकाई को अलग करता है, mockist शैली का केंद्र।
- [म्यूटेशन टेस्टिंग](../म्यूटेशन-टेस्टिंग/): मापता है कि परिणामी tests कोड को कितनी अच्छी तरह बाँधते हैं।
- [कैरेक्टराइज़ेशन टेस्ट](../कैरेक्टराइज़ेशन-टेस्ट/): आरंभिक बिंदु जब कोड पहले से tests के बिना मौजूद है।
- [इसे सरल रखें](../इसे-सरल-रखें/): green चरण की “सबसे सरल चीज़ जो संभवतः काम कर सके” इसे सीधे लागू करती है।
- [कंटीन्यूअस इंटीग्रेशन](../कंटीन्यूअस-इंटीग्रेशन/): उस तेज़, भरोसेमंद suite पर निर्भर है जिसे TDD उत्पन्न करता है।

## संदर्भ और आगे पढ़ने के लिए

- Kent Beck, *Test-Driven Development: By Example*, Addison-Wesley, 2002। <https://www.informit.com/store/test-driven-development-by-example-9780321146533>
- Kent Beck, “Canon TDD”, Software Design: Tidy First?, 2023। <https://newsletter.kentbeck.com/p/canon-tdd>
- Kent Beck और Cynthia Andres, *Extreme Programming Explained: Embrace Change*, दूसरा संस्करण, Addison-Wesley, 2004।
- Steve Freeman और Nat Pryce, *Growing Object-Oriented Software, Guided by Tests*, Addison-Wesley, 2009। <https://growing-object-oriented-software.com/>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018। <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, “TestDrivenDevelopment”, martinfowler.com, 2023। <https://martinfowler.com/bliki/TestDrivenDevelopment.html>
- Martin Fowler, Kent Beck, और David Heinemeier Hansson, “Is TDD Dead?”, martinfowler.com, 2014। <https://martinfowler.com/articles/is-tdd-dead/>
- Martin Fowler, “Mocks Aren't Stubs”, martinfowler.com। <https://martinfowler.com/articles/mocksArentStubs.html>
- Wikipedia, “Test-driven development”। <https://en.wikipedia.org/wiki/Test-driven_development>
