---
title: कंडीशनल को विघटित करें
slug: कंडीशनल-को-विघटित-करें
category: refactorings
kind: refactoring
summary: एक जटिल if कथन की शर्त और हर branch को उनके इरादे के अनुसार नामित functions में निकालें, ताकि conditional business नियम के एक कथन के रूप में पढ़े।
aliases:
  - कंडीशनल को विघटित करें
  - Decompose Conditional
tags:
  - refactoring
  - conditionals
  - readability
  - functions
related:
  - फ़ंक्शन-निकालें
  - कंडीशनल-एक्सप्रेशन-समेकित-करें
  - नेस्टेड-कंडीशनल-को-गार्ड-क्लॉज़-से-बदलें
  - कंडीशनल-को-पॉलीमॉर्फ़िज़्म-से-बदलें
  - वेरिएबल-निकालें
  - कंडीशनल-जटिलता
  - लंबा-फ़ंक्शन
  - टिप्पणियाँ
---
# कंडीशनल को विघटित करें

## सारांश

Decompose Conditional एक `if` कथन लेता है जिसकी शर्त और branches पढ़ने में कठिन हैं, और हर भाग पर [फ़ंक्शन निकालें](../फ़ंक्शन-निकालें/) लागू करता है: शर्त `isPeakPeriod(start)` जैसा एक function बन जाती है, और हर branch `peakCharge(session)` जैसा एक function बन जाती है। जो conditional बचता है वह छोटा है और कहता है कि नियम क्या है न कि इसकी गणना कैसे होती है। Martin Fowler इसे *Refactoring* में conditional तर्क को सरल बनाने पर अध्याय में पहले रखते हैं, और यह अक्सर किसी भी उलझे [conditional](https://en.wikipedia.org/wiki/Conditional_(computer_programming)) पर पहली चाल होती है।

## प्रेरणा

conditional तर्क एक program में जटिलता के सबसे सामान्य स्रोतों में से एक है। एक function जो एक कीमत की गणना करता है, तय करता है कि एक सूचना भेजनी है या नहीं, या एक request को route करता है, आमतौर पर अपनी अधिकांश पंक्तियाँ जाँचों और हर जाँच द्वारा शुरू किए गए काम पर खर्च करता है। कोड आपको ठीक-ठीक बताता है कि हर मामले में क्या होता है, लेकिन यह शायद ही कभी बताता है कि क्यों।

इन दो पंक्तियों की तुलना करें:

```typescript
if (start.getUTCDay() !== 0 && start.getUTCDay() !== 6 && start.getUTCHours() >= 16 && start.getUTCHours() < 21) {
```

```typescript
if (isPeakPeriod(start)) {
```

पहली सही है, और आप कुछ सेकंड में पता लगा सकते हैं कि इसका क्या मतलब है। दूसरी आपको तुरंत बताती है, और जब utility peak hours की परिभाषा बदलती है, तो इसे बदलने के लिए एक स्पष्ट रूप से नामित स्थान है। यह refactoring का पूरा तर्क है: एक लंबी शर्त इरादे (“क्या यह peak समय है?”) को कार्यान्वयन (कौन से दिन और घंटे) के साथ मिलाती है, और इसे नाम देना दोनों को अलग करता है।

वही तर्क branches पर लागू होता है। जब एक `if` का हर पैर अंकगणित की कई पंक्तियाँ है, तो पाठक को निर्णय का आकार देखने के लिए दोनों पैरों को समझना पड़ता है। हर पैर को उसके उद्देश्य के अनुसार नामित एक function में निकालना, जैसे `peakCharge` और `offPeakCharge`, एक कंकाल छोड़ता है जिसे आप एक नज़र में पढ़ सकते हैं।

विशिष्ट संकेत:

- एक शर्त जो कई पंक्तियों में फैली है या `&&` और `||` के साथ दो या तीन से अधिक clauses मिलाती है।
- एक `if` के ऊपर एक टिप्पणी जो समझाती है कि शर्त का क्या मतलब है (“weekday दोपहर peak हैं”)। टिप्पणी वह नाम है जो function का होना चाहिए ([टिप्पणियाँ](../टिप्पणियाँ/) देखें)।
- branches जो इतनी लंबी हैं कि आप `else` और `if` को एक screen पर नहीं देख सकते।
- वही शर्त कई स्थानों पर दोहराई गई, कभी-कभी मामूली भिन्नताओं के साथ जो bugs हो सकती हैं।
- एक [लंबा फ़ंक्शन](../लंबा-फ़ंक्शन/) जहाँ conditionals लंबाई का अधिकांश भाग बनाते हैं।

Decompose Conditional Fowler की catalog में conditional तर्क की कई refactorings के बीच बैठता है, और यह जानना मदद करता है कि आप किसके लिए हाथ बढ़ा रहे हैं। Decompose Conditional निर्णय की संरचना को ठीक वैसे ही रखता है जैसी यह है और केवल नाम जोड़ता है: एक शर्त, दो branches, वही आकार। [कंडीशनल एक्सप्रेशन समेकित करें](../कंडीशनल-एक्सप्रेशन-समेकित-करें/) एक ही परिणाम की ओर ले जाने वाली कई अलग जाँचों को एक में मिलाकर संरचना बदलता है। [नेस्टेड कंडीशनल को गार्ड क्लॉज़ से बदलें](../नेस्टेड-कंडीशनल-को-गार्ड-क्लॉज़-से-बदलें/) विशेष मामलों को जल्दी returns के रूप में शीर्ष पर खींचकर संरचना बदलता है। [कंडीशनल को पॉलीमॉर्फ़िज़्म से बदलें](../कंडीशनल-को-पॉलीमॉर्फ़िज़्म-से-बदलें/) हर branch को एक class में ले जाकर conditional को पूरी तरह हटाता है। ये अक्सर क्रम में चलते हैं: guard clauses के साथ समतल करें, जो एक साथ होना चाहिए उसे मिलाएँ, फिर जो बचा है उसे विघटित करें ताकि हर शेष शर्त का एक नाम हो। Decompose Conditional चारों में सबसे रूढ़िवादी है, यही कारण है कि यह आमतौर पर पहले करना सुरक्षित है और इसे शायद ही कभी परीक्षणों में किसी बदलाव की ज़रूरत होती है।

यह परीक्षण करने का एक उपयोगी तरीका कि क्या एक विघटन सफल हुआ, शेष conditional को किसी ऐसे व्यक्ति को ज़ोर से पढ़ना है जो business जानता है लेकिन कोड नहीं। “अगर session peak अवधि के दौरान शुरू हुआ, तो peak दर लगाएँ; अन्यथा off-peak दर लगाएँ” कुछ ऐसा लगना चाहिए जो वे कहेंगे। अगर आपको अभी भी अनुवाद करने की ज़रूरत है, तो नाम अभी सही नहीं हैं।

## प्रक्रिया

1. **शर्त पर [फ़ंक्शन निकालें](../फ़ंक्शन-निकालें/) लागू करें।** function का नाम domain की भाषा में एक प्रश्न या predicate के रूप में रखें: `isPeakPeriod`, `isEligibleForFreeShipping`, `requiresManualReview`। एक boolean return करने वाला function एक [predicate](https://en.wikipedia.org/wiki/Predicate_(mathematical_logic)) है, और इसका नाम “if” के बाद स्वाभाविक रूप से पढ़ना चाहिए।
2. **परीक्षण चलाएँ।**
3. **conditional की हर branch पर Extract Function लागू करें।** हर एक का नाम इस अनुसार रखें कि यह क्या उत्पन्न करता है या करता है, इसकी स्थिति के अनुसार नहीं (“thenBranch” एक नाम नहीं है)।
4. **परीक्षण चलाएँ।**
5. **परिणाम को व्यवस्थित करें।** छोटी branches के साथ, `if` कथन अक्सर एक [ternary](https://en.wikipedia.org/wiki/Ternary_conditional_operator) expression या एक अकेला return बन जाता है। यह केवल तभी करें जब यह बेहतर पढ़े।
6. **commit करें।**

अगर शर्त लंबी है लेकिन केवल एक बार और केवल स्थानीय रूप से उपयोग होती है, तो [वेरिएबल निकालें](../वेरिएबल-निकालें/) चरण 1 के लिए Extract Function का एक हल्का विकल्प है: `const isPeak = ...;` एक नया function बनाए बिना शर्त को नाम देता है। एक function पसंद करें जब शर्त का पुन: उपयोग होता है, जब यह अपने परीक्षणों की हक़दार है, या जब यह किसी अन्य object से संबंधित है।

## उदाहरण

एक electric vehicle charging network हर charging session का kilowatt-hour द्वारा bill करता है। peak hours (weekdays 16:00 से 21:00 UTC) के दौरान एक उच्च दर लागू होती है और कोई idle शुल्क नहीं है; off-peak sessions एक कम दर और battery भरने के बाद plugged in रहने के लिए एक प्रति-मिनट शुल्क का उपयोग करते हैं।

```typescript
interface Tariff {
  peakRatePerKwh: number; // in cents
  offPeakRatePerKwh: number;
  idleFeePerMinute: number;
  idleGraceMinutes: number;
}

interface ChargingSession {
  stationId: string;
  start: Date;
  energyKwh: number;
  idleMinutes: number;
}

export function sessionCharge(session: ChargingSession, tariff: Tariff): number {
  let charge: number;
  const day = session.start.getUTCDay();
  const hour = session.start.getUTCHours();
  if (day !== 0 && day !== 6 && hour >= 16 && hour < 21) {
    charge = Math.round(session.energyKwh * tariff.peakRatePerKwh);
  } else {
    const billableIdle = Math.max(0, session.idleMinutes - tariff.idleGraceMinutes);
    charge =
      Math.round(session.energyKwh * tariff.offPeakRatePerKwh) +
      billableIdle * tariff.idleFeePerMinute;
  }
  return charge;
}
```

यह एक भयानक function नहीं है। लेकिन शर्त एक पहेली है (दिन 0 और 6 क्या हैं?), और business नियम “peak बनाम off-peak” अंकगणित में दबा है।

**चरण 1: शर्त निकालें।** predicate को domain से एक नाम मिलता है। घंटों को नामित constants में ले जाना एक छोटा बोनस है जो स्वाभाविक रूप से निकलता है।

```typescript
const PEAK_START_HOUR_UTC = 16;
const PEAK_END_HOUR_UTC = 21;

function isWeekend(date: Date): boolean {
  const day = date.getUTCDay();
  return day === 0 || day === 6;
}

function isPeakPeriod(start: Date): boolean {
  const hour = start.getUTCHours();
  return !isWeekend(start) && hour >= PEAK_START_HOUR_UTC && hour < PEAK_END_HOUR_UTC;
}
```

**चरण 3: हर branch निकालें।** हर पैर एक function बन जाता है जो एक प्रकार के शुल्क की गणना करता है।

```typescript
function peakCharge(session: ChargingSession, tariff: Tariff): number {
  return Math.round(session.energyKwh * tariff.peakRatePerKwh);
}

function offPeakCharge(session: ChargingSession, tariff: Tariff): number {
  const billableIdle = Math.max(0, session.idleMinutes - tariff.idleGraceMinutes);
  return Math.round(session.energyKwh * tariff.offPeakRatePerKwh) + billableIdle * tariff.idleFeePerMinute;
}
```

**चरण 5: व्यवस्थित करें।** दोनों branches के एक call तक सिमटने के साथ, परिवर्तनशील `charge` variable के मौजूद रहने का कोई कारण नहीं है, और एक ternary नियम को एक पंक्ति में बताता है।

```typescript
export function sessionCharge(session: ChargingSession, tariff: Tariff): number {
  return isPeakPeriod(session.start) ? peakCharge(session, tariff) : offPeakCharge(session, tariff);
}

// Usage
const tariff: Tariff = { peakRatePerKwh: 45, offPeakRatePerKwh: 28, idleFeePerMinute: 40, idleGraceMinutes: 10 };

const commuterEvening: ChargingSession = {
  stationId: "SEA-0042",
  start: new Date("2026-05-13T17:30:00Z"), // Wednesday
  energyKwh: 32.5,
  idleMinutes: 25,
};
const saturdayMorning: ChargingSession = { ...commuterEvening, start: new Date("2026-05-16T09:00:00Z") };

console.log(sessionCharge(commuterEvening, tariff)); // 1463 (peak, no idle fee)
console.log(sessionCharge(saturdayMorning, tariff)); // 1510 (910 energy + 15 idle minutes x 40)
```

शीर्ष-स्तरीय function अब business नियम के रूप में पढ़ता है। हर टुकड़ा स्वतंत्र रूप से परीक्षण योग्य भी है: आप tariffs बनाए बिना `isPeakPeriod` के लिए तिथियों की एक table लिख सकते हैं, और यह परवाह किए बिना कि कौन सा दिन है idle-शुल्क अंकगणित का परीक्षण कर सकते हैं। जब utility peak और off-peak के बीच एक “shoulder” अवधि जोड़ती है, तो conditional संरचना इतनी दृश्य है कि आप सही अगली चाल देखेंगे, जो एक तीसरी branch या दर अवधियों का एक lookup हो सकती है।

## कब उपयोग करें

- **जब एक शर्त को पढ़ने में प्रयास लगता है।** अगर आपको इसे समझने के लिए अपने दिमाग़ में इसका अनुकरण करना पड़ता है, तो इसे एक नाम दें।
- **जब एक टिप्पणी एक शर्त या एक शाखा को समझाती है।** टिप्पणी को एक फ़ंक्शन नाम में बदलें और टिप्पणी हटा दें।
- **जब शाखाएँ इतनी लंबी हैं कि निर्णय का आकार छिप जाता है।** उन्हें निकालना कंडीशनल को एक पठनीय रूपरेखा में बदलता है।
- **जब वही शर्त कई स्थानों पर दिखती है।** एक नामित प्रेडिकेट दोहराव और प्रतियों के अलग बहने के जोखिम को हटाता है।
- **जब आप निर्णय का काम से अलग परीक्षण करना चाहते हैं।** प्रेडिकेट और शाखा फ़ंक्शन हर एक को केंद्रित यूनिट परीक्षण मिल सकते हैं।
- **एक बड़े बदलाव की तैयारी के रूप में,** जैसे [कंडीशनल को पॉलीमॉर्फ़िज़्म से बदलें](../कंडीशनल-को-पॉलीमॉर्फ़िज़्म-से-बदलें/), जो आसान है जब हर शाखा पहले से एक फ़ंक्शन है।

## कब उपयोग न करें

- **जब शर्त पहले से स्पष्ट है।** `if (cart.items.length === 0)` को `if (isCartEmpty(cart))` बनने की ज़रूरत नहीं है जब तक जाँच दोहराई न जाए या इसमें सूक्ष्मताएँ न हों। extraction की indirection में एक छोटी लागत है; इसे वहाँ खर्च करें जहाँ यह समझ ख़रीदती है।
- **जब वास्तविक समस्या कई शर्तें हैं जो सभी एक ही परिणाम की ओर ले जाती हैं।** उन्हें पहले [कंडीशनल एक्सप्रेशन समेकित करें](../कंडीशनल-एक्सप्रेशन-समेकित-करें/) के साथ मिलाएँ, फिर संयुक्त शर्त को विघटित करें अगर यह अभी भी पढ़ने में कठिन है।
- **जब वास्तविक समस्या nesting है।** विशेष मामलों को संभालने के लिए मौजूद गहरे nested `if` कथन जल्दी returns के रूप में बेहतर पढ़ते हैं। पहले [नेस्टेड कंडीशनल को गार्ड क्लॉज़ से बदलें](../नेस्टेड-कंडीशनल-को-गार्ड-क्लॉज़-से-बदलें/) का उपयोग करें।
- **जब एक type code पर वही switch पूरे codebase में दिखता है।** हर शर्त और branch को नाम देना स्थानीय रूप से मदद करता है, लेकिन स्थायी सुधार [कंडीशनल को पॉलीमॉर्फ़िज़्म से बदलें](../कंडीशनल-को-पॉलीमॉर्फ़िज़्म-से-बदलें/) है। [दोहराए गए स्विच](../दोहराए-गए-स्विच/) देखें।
- **जब आप ईमानदार नाम नहीं खोज सकते।** `checkCondition1` और `handleCaseA` कोड को समझाए बिना छिपाते हैं। अगर आप नियम को इतनी अच्छी तरह नहीं समझते कि इसे नाम दे सकें, तो refactor करने से पहले किसी ऐसे व्यक्ति से पूछें जो समझता है।

## संबंधित पैटर्न

- [फ़ंक्शन निकालें](../फ़ंक्शन-निकालें/): अंतर्निहित refactoring; Decompose Conditional एक conditional के भागों पर लागू Extract Function है।
- [वेरिएबल निकालें](../वेरिएबल-निकालें/): केवल एक बार उपयोग की गई शर्त को नाम देने का एक हल्का तरीका।
- [कंडीशनल एक्सप्रेशन समेकित करें](../कंडीशनल-एक्सप्रेशन-समेकित-करें/): एक ही परिणाम वाली कई जाँचों को एक शर्त में मिलाता है, जिसे आप फिर अक्सर विघटित करते हैं।
- [नेस्टेड कंडीशनल को गार्ड क्लॉज़ से बदलें](../नेस्टेड-कंडीशनल-को-गार्ड-क्लॉज़-से-बदलें/): nesting को समतल करता है ताकि मुख्य path अलग दिखे; विघटन का पूरक है।
- [कंडीशनल को पॉलीमॉर्फ़िज़्म से बदलें](../कंडीशनल-को-पॉलीमॉर्फ़िज़्म-से-बदलें/): अगला कदम जब branches type के अनुसार भिन्न होती हैं और पूरे कोड में दोहराती हैं।
- [कंडीशनल जटिलता](../कंडीशनल-जटिलता/): वह code smell जिसे यह refactoring सबसे सीधे संबोधित करती है।
- [लंबा फ़ंक्शन](../लंबा-फ़ंक्शन/): लंबे conditionals लंबे functions का एक लगातार कारण हैं।
- [टिप्पणियाँ](../टिप्पणियाँ/): एक शर्त को समझाने वाली टिप्पणी भेष में एक function नाम है।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018। अध्याय 10, “Simplifying Conditional Logic”, Decompose Conditional के साथ शुरू होता है। <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, “Decompose Conditional”, Refactoring catalog, refactoring.com। <https://refactoring.com/catalog/decomposeConditional.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, पहला संस्करण (Kent Beck, John Brant, William Opdyke, और Don Roberts के साथ), Addison-Wesley, 1999। refactoring का मूल विवरण।
- Kent Beck, *Smalltalk Best Practice Patterns*, Prentice Hall, 1997। Composed Method और Intention Revealing Selector patterns जो शर्तों और branches को नाम देने को प्रेरित करते हैं।
- Joshua Kerievsky, *Refactoring to Patterns*, Addison-Wesley, 2004। conditional तर्क की बड़ी refactorings, Replace Conditional Logic with Strategy सहित।
- Steve McConnell, *Code Complete*, दूसरा संस्करण, Microsoft Press, 2004। अध्याय 19, “General Control Issues”, boolean expressions और जटिल शर्तों को वश में करने को कवर करता है।
- Robert C. Martin, *Clean Code: A Handbook of Agile Software Craftsmanship*, Prentice Hall, 2008। अच्छे नाम वाले functions में conditionals को encapsulate करने पर सलाह।
- Wikipedia, “Cyclomatic complexity”। उन निर्णय paths का एक माप जो conditionals जोड़ते हैं। <https://en.wikipedia.org/wiki/Cyclomatic_complexity>
