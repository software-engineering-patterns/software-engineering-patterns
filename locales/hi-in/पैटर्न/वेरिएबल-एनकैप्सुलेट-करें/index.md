---
title: वेरिएबल एनकैप्सुलेट करें
slug: वेरिएबल-एनकैप्सुलेट-करें
category: refactorings
kind: refactoring
summary: व्यापक रूप से उपयोग किए जाने वाले data के हर read और write को functions की एक जोड़ी के ज़रिए भेजें, ताकि पहुँच को एक स्थान पर नियंत्रित, देखा, और बदला जा सके।
aliases:
  - वेरिएबल एनकैप्सुलेट करें
  - फ़ील्ड एनकैप्सुलेट करें
  - स्व-एनकैप्सुलेट फ़ील्ड
  - Encapsulate Variable
  - Encapsulate Field
  - Self-Encapsulate Field
tags:
  - refactoring
  - encapsulation
  - mutable-state
  - data
related:
  - रिकॉर्ड-एनकैप्सुलेट-करें
  - कलेक्शन-एनकैप्सुलेट-करें
  - ग्लोबल-डेटा
  - परिवर्तनशील-डेटा
  - वेरिएबल-का-नाम-बदलें
  - सेटिंग-मेथड-हटाएँ
  - सूचना-छिपाना
  - सिंगलटन
---
# वेरिएबल एनकैप्सुलेट करें

## सारांश

Encapsulate Variable उस data को लेता है जिसे कोड सीधे पढ़ता और लिखता है, जैसे एक module-स्तरीय variable, एक साझा configuration object, या एक public field, और इसके सामने एक getter और एक setter function रखता है। हर पहुँच तब उन functions के ज़रिए जाती है। पहले दिन व्यवहार के बारे में कुछ नहीं बदलता, लेकिन आपने एक बिखरी, अदृश्य निर्भरता को एक अकेले choke point में बदल दिया है जहाँ आप data को validate, log, copy, या पुनर्गठित कर सकते हैं। Martin Fowler की *Refactoring* के पहले संस्करण में निकटतम प्रविष्टियाँ Encapsulate Field और Self Encapsulate Field थीं।

## प्रेरणा

functions को refactor करना आसान है। अगर आप एक का नाम बदलना या उसे ले जाना चाहते हैं, तो आप पुराने को एक forwarder के रूप में पीछे छोड़ सकते हैं जब तक callers migrate करते हैं। data कठिन है। एक variable के पास forward करने के लिए कोई body नहीं है: इसे पढ़ने या लिखने वाले कोड के हर टुकड़े को उसी क्षण बदलना होगा जब आप इसे ले जाते हैं या इसका नाम बदलते हैं। एक छोटे function में एक स्थानीय variable के लिए यह तुच्छ है। एक व्यापक scope वाले data के लिए, यह पाँच-मिनट के बदलाव और एक सप्ताह के समन्वय के बीच का अंतर है।

यही कारण है कि Fowler व्यापक-scope परिवर्तनशील data को refactoring की मुख्य बाधाओं में से एक मानते हैं, और code smells में [ग्लोबल डेटा](../ग्लोबल-डेटा/) और [परिवर्तनशील डेटा](../परिवर्तनशील-डेटा/) को सूचीबद्ध करते हैं। जिस इलाज तक वे पहले पहुँचते हैं वह data को functions के पीछे [encapsulate](https://en.wikipedia.org/wiki/Encapsulation_(computer_programming)) करना है, एक कठिन समस्या (data को पुनर्गठित करना) को एक आसान में (functions को पुनर्गठित करना) बदलना।

एक बार सभी पहुँच एक getter और एक setter के ज़रिए बहती है, कई चीज़ें संभव हो जाती हैं:

- **आप देख सकते हैं कि data कौन बदलता है।** setter में एक breakpoint या एक log पंक्ति रखें, और सिस्टम में हर write दिखता है। प्रत्यक्ष पहुँच के साथ, एक मान को अधिलेखित करने वाले कोड को खोजने का मतलब पूरे codebase में खोजना है।
- **आप writes को validate कर सकते हैं।** एक setter एक ऋणात्मक slot लंबाई या एक time zone को अस्वीकार कर सकता है जिसका सिस्टम समर्थन नहीं करता, write के क्षण पर बजाय बाद में, कारण से दूर।
- **आप mutation को नियंत्रित कर सकते हैं।** getter एक प्रति या एक केवल-पढ़ने वाला view return कर सकता है ताकि callers आपकी पीठ पीछे साझा स्थिति न बदल सकें।
- **आप प्रतिनिधित्व बदल सकते हैं।** एक बार कोई variable को सीधे नहीं छूता, आप इसका नाम बदल सकते हैं, इसे एक class में ले जा सकते हैं, इसे दो fields में विभाजित कर सकते हैं, या इसे एक database से लोड कर सकते हैं, और केवल दो accessor functions बदलते हैं।

यह [सूचना छिपाना](../सूचना-छिपाना/) है, वह विचार जिसे David Parnas ने 1972 में प्रस्तुत किया: बदलने की संभावना वाले हर निर्णय को एक interface के पीछे रखें ताकि बाक़ी सिस्टम उस पर निर्भर न हो। Encapsulate Variable इसे सबसे विनम्र निर्णय पर लागू करता है, “यह मान कहाँ रहता है?”

encapsulation संरचना वाले data के लिए भी पहला कदम है। एक बार एक record accessors के पीछे हो, [रिकॉर्ड एनकैप्सुलेट करें](../रिकॉर्ड-एनकैप्सुलेट-करें/) इसे एक class में बदल सकता है, और [कलेक्शन एनकैप्सुलेट करें](../कलेक्शन-एनकैप्सुलेट-करें/) callers को एक साझा सूची mutate करने से रोक सकता है।

## प्रक्रिया

1. **variable को पढ़ने और update करने के लिए encapsulating functions बनाएँ।** TypeScript में, एक `get` function और एक `set` function export करने वाला एक module module-स्तरीय data के लिए सामान्य आकार है। एक class field के लिए, methods या `get` और `set` accessors के साथ एक private field का उपयोग करें।
2. **static जाँचें चलाएँ।** नए functions compile होते हैं और अभी कुछ नहीं करते।
3. **variable के हर प्रत्यक्ष संदर्भ को उपयुक्त function की एक call से बदलें।** हर प्रतिस्थापन के बाद, या हर file के बाद परीक्षण करें। reads getter calls बन जाते हैं; assignments setter calls बन जाते हैं।
4. **variable की दृश्यता सीमित करें।** इसे export करना बंद करें, या field को `private` चिह्नित करें (या एक `#` private field का उपयोग करें)। आपसे छूटा कोई भी संदर्भ अब compile में विफल होता है, जो इस कदम का बिंदु है। अगर एक भाषा या एक गतिशील पहुँच path आपको इसे सीमित नहीं करने देता, तो variable का नाम कुछ स्पष्ट रूप से आंतरिक में बदलें और जाँचें कि क्या टूटता है।
5. **परीक्षण करें।**
6. **अगर मान एक record या collection है, तो तय करें कि इसकी सामग्री की रक्षा कैसे करें।** variable को encapsulate करना पुनः assignment रोकता है, लेकिन object प्राप्त करने वाला एक caller अभी भी इसके fields बदल सकता है। या तो एक प्रति return करें, एक केवल-पढ़ने वाला view return करें, या [रिकॉर्ड एनकैप्सुलेट करें](../रिकॉर्ड-एनकैप्सुलेट-करें/) या [कलेक्शन एनकैप्सुलेट करें](../कलेक्शन-एनकैप्सुलेट-करें/) के साथ आगे जाएँ।

## उदाहरण

एक clinic appointment सिस्टम अपनी scheduling नीति एक साझा, परिवर्तनशील object में रखता है। एक admin endpoint इसे run time पर बदलता है, और कई modules इसे पढ़ते हैं।

```typescript
// scheduling-policy.ts
export interface SchedulingPolicy {
  slotMinutes: number;
  bufferMinutes: number;
  timeZone: string;
}

export const schedulingPolicy: SchedulingPolicy = {
  slotMinutes: 30,
  bufferMinutes: 10,
  timeZone: "America/Chicago",
};

// admin-routes.ts
schedulingPolicy.slotMinutes = body.slotMinutes;
schedulingPolicy.timeZone = body.timeZone;

// availability.ts
const step = schedulingPolicy.slotMinutes + schedulingPolicy.bufferMinutes;

// reminder-job.ts: a "temporary" tweak during a holiday week, never reverted
schedulingPolicy.bufferMinutes = 0;
```

TypeScript का module सिस्टम पहले से अन्य files को एक imported binding को पुनः assign करने से रोकता है, इसलिए कोई बाहर से `schedulingPolicy = ...` नहीं लिख सकता। लेकिन कोई भी इसके fields बदल सकता है। एक bug report कहती है कि appointments बिना buffer के एक के बाद एक book होते हैं, और दोषी को खोजने का मतलब `bufferMinutes =` के लिए हर file में खोजना है। कोई validation नहीं है, इसलिए admin form में एक typo `slotMinutes` को शून्य पर set कर सकता है और सभी के लिए उपलब्धता तोड़ सकता है।

**चरण 1: accessor functions बनाएँ।** मौजूदा export को अभी के लिए रखें ताकि आपके migrate करते समय कोड अभी भी compile हो।

```typescript
// scheduling-policy.ts
export interface SchedulingPolicy {
  slotMinutes: number;
  bufferMinutes: number;
  timeZone: string;
}

export const schedulingPolicy: SchedulingPolicy = {
  slotMinutes: 30,
  bufferMinutes: 10,
  timeZone: "America/Chicago",
};

export function getSchedulingPolicy(): SchedulingPolicy {
  return schedulingPolicy;
}

export function setSchedulingPolicy(next: SchedulingPolicy): void {
  Object.assign(schedulingPolicy, next);
}
```

**चरण 2: प्रत्यक्ष संदर्भों को बदलें, एक बार में एक file।**

```typescript
// admin-routes.ts
setSchedulingPolicy({ ...getSchedulingPolicy(), slotMinutes: body.slotMinutes, timeZone: body.timeZone });

// availability.ts
const policy = getSchedulingPolicy();
const step = policy.slotMinutes + policy.bufferMinutes;
```

`reminder-job.ts` में छुट्टी का बदलाव एक write है जो कभी नहीं होना चाहिए था। इसे एक setter call में बदलना इसे review में दृश्य बनाता है, जहाँ इसे हटाया जा सकता है।

**चरण 3: दृश्यता सीमित करें और सामग्री की रक्षा करें।** variable export करना बंद करें। अब कोई भी छूटा संदर्भ एक compile error है। फिर getter से एक frozen प्रति return करवाएँ, और setter में validation और एक audit hook जोड़ें।

```typescript
// scheduling-policy.ts
export interface SchedulingPolicy {
  readonly slotMinutes: number;
  readonly bufferMinutes: number;
  readonly timeZone: string;
}

type PolicyListener = (previous: SchedulingPolicy, next: SchedulingPolicy) => void;

let current: SchedulingPolicy = Object.freeze({
  slotMinutes: 30,
  bufferMinutes: 10,
  timeZone: "America/Chicago",
});

const listeners: PolicyListener[] = [];

export function getSchedulingPolicy(): SchedulingPolicy {
  return current;
}

export function setSchedulingPolicy(next: SchedulingPolicy): void {
  if (!Number.isInteger(next.slotMinutes) || next.slotMinutes < 5 || next.slotMinutes > 240) {
    throw new RangeError(`slotMinutes must be an integer from 5 to 240, got ${next.slotMinutes}`);
  }
  if (!Number.isInteger(next.bufferMinutes) || next.bufferMinutes < 0) {
    throw new RangeError(`bufferMinutes must be a non-negative integer, got ${next.bufferMinutes}`);
  }
  if (!Intl.supportedValuesOf("timeZone").includes(next.timeZone)) {
    throw new RangeError(`Unsupported time zone: ${next.timeZone}`);
  }
  const previous = current;
  current = Object.freeze({ ...next });
  for (const listener of listeners) listener(previous, current);
}

export function onSchedulingPolicyChange(listener: PolicyListener): void {
  listeners.push(listener);
}
```

क्योंकि संग्रहीत object frozen है और हर update इसे एक नए frozen object से बदलता है, getter इसे सीधे return कर सकता है: callers इसे mutate नहीं कर सकते, और `readonly` modifiers compiler को प्रयासों को अस्वीकार करवाते हैं। एक caller जो एक पुरानी नीति पकड़े रहता है एक गणना के बीच में fields को बदलते देखने के बजाय एक संगत snapshot रखता है।

उपयोग अब ऐसा दिखता है:

```typescript
import {
  getSchedulingPolicy,
  onSchedulingPolicyChange,
  setSchedulingPolicy,
} from "./scheduling-policy.js";

onSchedulingPolicyChange((previous, next) => {
  console.info("scheduling policy changed", { previous, next });
});

setSchedulingPolicy({ ...getSchedulingPolicy(), bufferMinutes: 15 });

try {
  setSchedulingPolicy({ ...getSchedulingPolicy(), slotMinutes: 0 });
} catch (error) {
  console.error((error as Error).message); // slotMinutes must be an integer from 5 to 240, got 0
}
```

अगली बार जब कोई पूछता है “buffer किसने बदला?”, listener उत्तर देता है। और अगर नीति बाद में एक database में चली जाती है या प्रति-clinic बन जाती है, तो केवल यह module बदलता है; बाक़ी सिस्टम पहले से `getSchedulingPolicy()` को call करता है।

**एक class-field भिन्नता।** एक class पर एक public field के लिए, TypeScript के `get` और `set` accessors आपको किसी भी call site syntax को बदले बिना encapsulate करने देते हैं: `clinic.capacity = 12` compile होता रहता है, लेकिन अब आपका setter चलाता है। यह सुविधाजनक है, और यह इस तथ्य को छिपाता है कि एक assignment काम करता है। स्पष्ट methods पसंद करें जब setter validate करता है या उसके side effects हैं जिनके बारे में callers को जागरूक होना चाहिए।

## कब उपयोग करें

- **जब डेटा एक से अधिक मॉड्यूल से पढ़ा या लिखा जाता है।** स्कोप जितना व्यापक, एक एक्सेस बिंदु उतना अधिक लाभ देता है। मॉड्यूल-स्तरीय वेरिएबल, साझा कॉन्फ़िगरेशन ऑब्जेक्ट, और सार्वजनिक फ़ील्ड सामान्य उम्मीदवार हैं।
- **जब आपको पता लगाना है कि एक मान कौन बदलता है।** एक सेटर लॉग, ट्रेस, या ब्रेक करने के लिए एक अकेला स्थान है।
- **जब आप राइट को मान्य करना चाहते हैं।** अमान्य मानों को उसी क्षण अस्वीकार करें जब वे सेट होते हैं, कारण के क़रीब।
- **जब आप डेटा को ले जाने, नाम बदलने, या पुनर्गठित करने की योजना बनाते हैं।** पहले एनकैप्सुलेट करें, फिर फ़ंक्शनों के पीछे प्रतिनिधित्व बदलें। व्यापक-स्कोप नाम बदलने के लिए [वेरिएबल का नाम बदलें](../वेरिएबल-का-नाम-बदलें/) देखें।
- **एनकैप्सुलेट रिकॉर्ड या एनकैप्सुलेट कलेक्शन की ओर पहले कदम के रूप में।** सामग्री को नियंत्रित करने से पहले संदर्भ पर नियंत्रण प्राप्त करें।
- **जब परीक्षण के लिए ग्लोबल स्टेट को सुलझा रहे हों।** एक सेटर परीक्षणों को एक ज्ञात मान स्थापित करने और बाद में पुराने को बहाल करने का एक नियंत्रित तरीका देता है।

## कब उपयोग न करें

- **छोटे functions में स्थानीय variables के लिए।** अगर हर उपयोग एक ही screen पर है, तो accessors सुरक्षा के बिना औपचारिकता जोड़ते हैं।
- **अपरिवर्तनीय मानों के लिए।** एक `const` संख्या या एक गहराई से frozen object को callers द्वारा बदला नहीं जा सकता, इसलिए अधिकांश प्रेरणा चली जाती है। Fowler नोट करते हैं कि अपरिवर्तनीय data को encapsulation की बहुत कम ज़रूरत है, हालाँकि यह फिर भी मदद कर सकता है अगर आप इसे ले जाने या नाम बदलने की उम्मीद करते हैं।
- **जब एक getter और एक setter बस field को एक अलग नाम के तहत उजागर करते हैं।** accessors जो बिना किसी जाँच या प्रतिलिपि के हर read और write को आगे भेजते हैं एक migration के दौरान कुछ न होने से बेहतर हैं, लेकिन अपने आप में वे एक पतला भेष हैं। लक्ष्य व्यवहार को data के बगल में ले जाना है, boilerplate उत्पन्न करना नहीं। [सेटिंग मेथड हटाएँ](../सेटिंग-मेथड-हटाएँ/) देखें जब एक field बिल्कुल writable नहीं होना चाहिए।
- **जब वास्तविक सुधार data साझा करना बंद करना है।** कभी-कभी एक global को encapsulate करना बस एक [सिंगलटन](../सिंगलटन/) बनाता है। अगर हर caller मान को एक parameter के रूप में प्राप्त कर सकता है, तो इसे स्पष्ट रूप से पास करना अक्सर साफ़ और परीक्षण करने में आसान है।
- **जब पहुँच एक hot path पर है और getter बड़े data की प्रतिलिपि बनाता है।** हर read पर एक बड़े array की एक रक्षात्मक प्रति return करना महँगा हो सकता है; इसके बजाय freeze करें और साझा करें, या एक केवल-पढ़ने वाले view का उपयोग करें।

## संबंधित पैटर्न

- [रिकॉर्ड एनकैप्सुलेट करें](../रिकॉर्ड-एनकैप्सुलेट-करें/): एक encapsulated variable में रखे एक record को एक class से बदलता है जो इसके fields को नियंत्रित करती है।
- [कलेक्शन एनकैप्सुलेट करें](../कलेक्शन-एनकैप्सुलेट-करें/): इसके बजाय add और remove operations उजागर करके callers को एक साझा collection mutate करने से रोकता है।
- [ग्लोबल डेटा](../ग्लोबल-डेटा/): वह code smell जिसे यह refactoring पहले संबोधित करती है।
- [परिवर्तनशील डेटा](../परिवर्तनशील-डेटा/): उस data की व्यापक smell जो उन तरीकों से बदलता है जिनका पालन करना कठिन है।
- [वेरिएबल का नाम बदलें](../वेरिएबल-का-नाम-बदलें/): एक व्यापक रूप से उपयोग किए जाने वाले variable का नाम बदलना encapsulate होने के बाद बहुत सुरक्षित है।
- [सेटिंग मेथड हटाएँ](../सेटिंग-मेथड-हटाएँ/): setter हटाता है जब एक मान निर्माण के बाद स्थिर होना चाहिए।
- [सूचना छिपाना](../सूचना-छिपाना/): data को एक interface के पीछे रखने के पीछे का design सिद्धांत।
- [सिंगलटन](../सिंगलटन/): एक pattern जिसमें encapsulated globals अक्सर बदल जाते हैं, अच्छे या बुरे के लिए।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018। अध्याय 6 Encapsulate Variable प्रस्तुत करता है, और अध्याय 3 Global Data और Mutable Data smells पर चर्चा करता है। <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, “Encapsulate Variable”, Refactoring catalog, refactoring.com। <https://refactoring.com/catalog/encapsulateVariable.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, पहला संस्करण (Kent Beck, John Brant, William Opdyke, और Don Roberts के साथ), Addison-Wesley, 1999। “Encapsulate Field” और “Self Encapsulate Field” प्रविष्टियाँ।
- David L. Parnas, “On the Criteria To Be Used in Decomposing Systems into Modules”, *Communications of the ACM*, 15(12), 1972। information hiding का मूल कथन। <https://doi.org/10.1145/361598.361623>
- William Wulf और Mary Shaw, “Global Variable Considered Harmful”, *ACM SIGPLAN Notices*, 1973। अप्रतिबंधित साझा variables के विरुद्ध एक प्रारंभिक तर्क।
- Kent Beck, *Implementation Patterns*, Addison-Wesley, 2007। स्थिति, accessors, और setters कब उपयुक्त हैं पर चर्चा करता है।
- MDN Web Docs, “Object.freeze()”। <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Object/freeze>
- TypeScript दस्तावेज़ीकरण, “Classes”, `readonly`, `private`, `#` private fields, और `get` और `set` accessors को कवर करता है। <https://www.typescriptlang.org/docs/handbook/2/classes.html>
- Wikipedia, “Global variable”। <https://en.wikipedia.org/wiki/Global_variable>
