---
title: कंडीशनल एक्सप्रेशन समेकित करें
slug: कंडीशनल-एक्सप्रेशन-समेकित-करें
category: refactorings
kind: refactoring
summary: जब अलग जाँचों की एक श्रृंखला सभी एक ही परिणाम की ओर ले जाती है, तो उन्हें एक अकेली शर्त में मिलाएँ और उसे एक नाम दें।
aliases:
  - कंडीशनल एक्सप्रेशन को समेकित करें
  - Consolidate Conditional Expression
tags:
  - refactoring
  - conditionals
  - readability
  - boolean-logic
related:
  - कंडीशनल-को-विघटित-करें
  - नेस्टेड-कंडीशनल-को-गार्ड-क्लॉज़-से-बदलें
  - फ़ंक्शन-निकालें
  - क्वेरी-को-मॉडिफ़ायर-से-अलग-करें
  - डुप्लिकेट-कोड
  - कंडीशनल-जटिलता
  - एरो-कोड
---
# कंडीशनल एक्सप्रेशन समेकित करें

## सारांश

Consolidate Conditional Expression कई conditional जाँचें लेता है जो अलग-अलग लिखी गई हैं लेकिन एक ही परिणाम उत्पन्न करती हैं, उन्हें `||` या `&&` के साथ एक शर्त में मिलाता है, और फिर आमतौर पर उस शर्त को एक अच्छे नाम वाले function में निकालता है। चार `if` कथन जो हर एक शून्य return करते हैं एक अकेला `if (isIneligibleForRefund(booking)) return 0;` बन जाते हैं। कोड तब चार प्रतीत होती असंबंधित जाँचों के बजाय एक नियम (“अयोग्य bookings को कुछ नहीं मिलता”) बताता है। यह Martin Fowler की *Refactoring* में conditional तर्क को सरल बनाने पर अध्याय का भाग है।

## प्रेरणा

कोड अक्सर एक-एक जाँच करके बढ़ता है। एक refund function “non-refundable किरायों के लिए कोई refund नहीं” से शुरू होता है। एक महीने बाद कोई “प्रस्थान के बाद कोई refund नहीं” जोड़ता है। फिर “अगर पहले से refund हो चुका है तो कोई refund नहीं”, फिर “fraud समीक्षा के लिए चिह्नित bookings के लिए कोई refund नहीं”। हर जाँच एक अलग व्यक्ति द्वारा एक अलग ticket के लिए लिखी गई थी, इसलिए हर एक अपने `return 0` के साथ अपने `if` में बैठती है। परिणाम सही है, लेकिन यह पाठक को दो तरह से भ्रमित करता है।

पहला, यह छिपाता है कि जाँचें एक नियम हैं। एक पाठक चार अलग निर्णय देखता है और उसे नोटिस करना पड़ता है कि वे सभी ठीक एक ही काम करते हैं। दूसरा, यह जाँचों को स्वतंत्र दिखाता है, जैसे क्रम मायने रख सकता है या जैसे हर एक बाद में अपना विशेष handling विकसित कर सकती है। उन्हें मिलाना स्पष्ट रूप से कहता है: ये सभी एक ही परिणाम के कारण हैं, और परिणाम ही बिंदु है।

समेकन [फ़ंक्शन निकालें](../फ़ंक्शन-निकालें/) के लिए भी तैयारी करता है, जहाँ से अधिकांश मूल्य आता है। एक बार जाँचें एक अकेला expression हैं, तो आप उस expression को एक नाम दे सकते हैं जो समझाता है कि वे एक साथ क्यों हैं, जैसे `isIneligibleForRefund`। नाम शर्तों की एक सूची को नीति के एक कथन में बदलता है, जो ठीक वही है जो [कंडीशनल को विघटित करें](../कंडीशनल-को-विघटित-करें/) एक अकेली शर्त के लिए करता है।

refactoring के दो आकार हैं, और वे दो boolean operators पर map होते हैं:

- **एक ही परिणाम वाली जाँचों का एक क्रम** `||` (logical or) के साथ मिलता है। अगर उनमें से कोई भी सत्य है, तो परिणाम आता है।
- **nested जाँचें** `&&` (logical and) के साथ मिलती हैं। `if (a) { if (b) { ... } }` जिसके बाहरी block में और कुछ नहीं है `if (a && b) { ... }` के समान है।

क्योंकि JavaScript और TypeScript [short-circuit evaluation](https://en.wikipedia.org/wiki/Short-circuit_evaluation) का उपयोग करते हैं, संयुक्त expression शर्तों का मूल्यांकन मूल कथनों के उसी क्रम में करता है और परिणाम तय करने वाली पहली पर रुकता है। यह उन शर्तों के लिए व्यवहार संरक्षित करता है जो बाद वालों की रक्षा करती हैं, जैसे एक property पहुँच से पहले एक null जाँच।

विशिष्ट संकेत:

- कई लगातार `if` कथन जो एक ही मान return, throw, या assign करते हैं।
- nested `if` कथन जहाँ बाहरी block में आंतरिक `if` के अलावा कुछ नहीं है।
- जाँचों के एक समूह के ऊपर एक टिप्पणी, जैसे “कारण जिनसे हम refund नहीं कर सकते”, जो उन्हें एक चीज़ के रूप में वर्णित करती है।
- एक ही जल्दी return के तीन या चार बार दोहराए जाने के रूप में [डुप्लिकेट कोड](../डुप्लिकेट-कोड/)।

## प्रक्रिया

1. **सुनिश्चित करें कि किसी भी शर्त के side effects नहीं हैं।** एक शर्त जो log करती है, एक counter बढ़ाती है, या state संशोधित करती है मिलाने पर अर्थ बदलती है, क्योंकि short-circuiting इसे छोड़ सकता है। अगर एक करती है, तो पहले [क्वेरी को मॉडिफ़ायर से अलग करें](../क्वेरी-को-मॉडिफ़ायर-से-अलग-करें/) लागू करें, ताकि हर शर्त एक शुद्ध query हो।
2. **conditional कथनों में से दो लें और एक logical operator का उपयोग करके उनकी शर्तें मिलाएँ।** क्रमिक जाँचें `||` के साथ मिलती हैं; nested जाँचें `&&` के साथ मिलती हैं। मूल क्रम रखें।
3. **परीक्षण चलाएँ।**
4. **दोहराएँ** शेष शर्तों के लिए जब तक एक अकेला conditional न हो।
5. **परिणामी शर्त पर [फ़ंक्शन निकालें](../फ़ंक्शन-निकालें/) लागू करने पर विचार करें,** और इसका नाम इस अनुसार रखें कि शर्तें मिलकर क्या मतलब रखती हैं।
6. **परीक्षण चलाएँ और commit करें।**

कुछ व्यावहारिक सुझाव। मिश्रित `&&` और `||` expressions को parentheses में रखना चाहिए भले ही operator precedence parentheses को अनावश्यक बना दे; पाठकों को precedence table याद नहीं रखनी चाहिए। अगर एक संयुक्त शर्त एक दोहरे नकारात्मक के रूप में पढ़ती है, तो [De Morgan's laws](https://en.wikipedia.org/wiki/De_Morgan%27s_laws) आपको इसे पलटने देते हैं: `!(a || b)` `!a && !b` है। और अगर शर्तें असंख्य हैं, तो `.some()` या `.every()` के साथ नामित predicates का एक array एक बहुत लंबे expression से स्पष्ट हो सकता है।

## उदाहरण

एक airline की booking सर्विस गणना करती है कि जब एक यात्री रद्द करता है तो कितना refund करना है। समय के साथ, कई नियम जमा हुए हैं कि refund कब शून्य है।

```typescript
type FareClass = "basic" | "standard" | "flexible";

interface Booking {
  reference: string;
  fareClass: FareClass;
  departure: Date;
  paidCents: number;
  refundedCents: number;
  fraudHold: boolean;
}

export function refundAmount(booking: Booking, canceledAt: Date): number {
  if (booking.fareClass === "basic") return 0;
  if (canceledAt >= booking.departure) return 0;
  if (booking.refundedCents >= booking.paidCents) return 0;
  if (booking.fraudHold) return 0;

  const hoursBeforeDeparture = (booking.departure.getTime() - canceledAt.getTime()) / 3_600_000;
  const rate = booking.fareClass === "flexible" || hoursBeforeDeparture >= 72 ? 1 : 0.5;
  return Math.round((booking.paidCents - booking.refundedCents) * rate);
}
```

**चरण 1: side effects की जाँच करें।** सभी चार शर्तें fields पढ़ती हैं और मानों की तुलना करती हैं। उनमें से कोई भी कुछ संशोधित नहीं करती, इसलिए उन्हें मिलाना सुरक्षित है।

**चरण 2 से 4: शर्तें मिलाएँ।** जाँचें क्रम में हैं और एक परिणाम साझा करती हैं, इसलिए वे उसी क्रम में `||` के साथ जुड़ती हैं।

```typescript
export function refundAmount(booking: Booking, canceledAt: Date): number {
  if (
    booking.fareClass === "basic" ||
    canceledAt >= booking.departure ||
    booking.refundedCents >= booking.paidCents ||
    booking.fraudHold
  ) {
    return 0;
  }

  const hoursBeforeDeparture = (booking.departure.getTime() - canceledAt.getTime()) / 3_600_000;
  const rate = booking.fareClass === "flexible" || hoursBeforeDeparture >= 72 ? 1 : 0.5;
  return Math.round((booking.paidCents - booking.refundedCents) * rate);
}
```

**चरण 5: शर्त निकालें और इसे नाम दें।** संयुक्त शर्त एक अयोग्य booking की airline की परिभाषा है। यह एक नाम की हक़दार है, और इसकी कहीं और भी ज़रूरत हो सकती है: “Cancel booking” screen यात्री को पहले से बताने के लिए उसी predicate का उपयोग कर सकती है कि कोई refund लागू नहीं होता।

```typescript
export function isIneligibleForRefund(booking: Booking, canceledAt: Date): boolean {
  return (
    booking.fareClass === "basic" ||
    canceledAt >= booking.departure ||
    booking.refundedCents >= booking.paidCents ||
    booking.fraudHold
  );
}

function refundRate(booking: Booking, canceledAt: Date): number {
  const hoursBeforeDeparture = (booking.departure.getTime() - canceledAt.getTime()) / 3_600_000;
  return booking.fareClass === "flexible" || hoursBeforeDeparture >= 72 ? 1 : 0.5;
}

export function refundAmount(booking: Booking, canceledAt: Date): number {
  if (isIneligibleForRefund(booking, canceledAt)) return 0;
  return Math.round((booking.paidCents - booking.refundedCents) * refundRate(booking, canceledAt));
}

// Usage
const booking: Booking = {
  reference: "QX7P2L",
  fareClass: "standard",
  departure: new Date("2026-09-20T08:15:00Z"),
  paidCents: 42_000,
  refundedCents: 0,
  fraudHold: false,
};

console.log(refundAmount(booking, new Date("2026-09-10T12:00:00Z"))); // 42000 (more than 72 hours out)
console.log(refundAmount(booking, new Date("2026-09-19T12:00:00Z"))); // 21000 (inside 72 hours)
console.log(refundAmount({ ...booking, fareClass: "basic" }, new Date("2026-09-10T12:00:00Z"))); // 0
```

refund गणना अब दो कदमों के रूप में पढ़ती है: अयोग्य bookings को बाहर करें, फिर दर लागू करें। `refundRate` निकालना दूसरी शर्त पर लागू [कंडीशनल को विघटित करें](../कंडीशनल-को-विघटित-करें/) था जब आप वहाँ थे।

### nested आकार

`&&` रूप तब दिखता है जब एक `if` केवल दूसरे `if` को रखने के लिए मौजूद है। यहाँ एक loyalty program है जो एक lounge pass देता है:

```typescript
interface Member {
  tier: "silver" | "gold" | "platinum";
  suspended: boolean;
}

function grantsLoungePass(member: Member, isInternational: boolean): boolean {
  if (member.tier !== "silver") {
    if (!member.suspended) {
      if (isInternational) {
        return true;
      }
    }
  }
  return false;
}
```

nesting के तीन स्तर, कोई `else` branches नहीं, और बाहरी blocks में आंतरिक `if` के अलावा कुछ नहीं। यह तीन के रूप में लिखी गई एक शर्त है:

```typescript
function grantsLoungePass(member: Member, isInternational: boolean): boolean {
  return member.tier !== "silver" && !member.suspended && isInternational;
}
```

अगर किसी बाहरी block में अन्य कथन, या एक `else`, होता, तो संयोजन अब समतुल्य नहीं होता। यह इसके बजाय [नेस्टेड कंडीशनल को गार्ड क्लॉज़ से बदलें](../नेस्टेड-कंडीशनल-को-गार्ड-क्लॉज़-से-बदलें/) की स्थिति है।

## कब उपयोग करें

- **जब कई जाँचें ठीक एक ही परिणाम की ओर ले जाती हैं** और मिलकर एक नियम व्यक्त करती हैं, जैसे सभी कारण जिनसे एक अनुरोध अस्वीकार होता है या एक राशि शून्य होती है।
- **जब नेस्टेड इफ़ कथनों के बाहरी ब्लॉक में कोई अन्य कोड नहीं है** और कोई एल्स शाखाएँ नहीं हैं।
- **जब एक संयुक्त, नामित शर्त कहीं और उपयोगी होगी,** उदाहरण के लिए एक बटन को अक्षम करने या उपयोगकर्ता के कार्य का प्रयास करने से पहले एक संदेश दिखाने के लिए।
- **जब आप उसी प्रकार की एक और जाँच जोड़ने वाले हैं।** पहले समेकन का मतलब है कि नई जाँच एक पाँचवाँ बिखरा इफ़ बनने के बजाय एक नामित नियम में जाती है।
- **[नेस्टेड कंडीशनल को गार्ड क्लॉज़ से बदलें](../नेस्टेड-कंडीशनल-को-गार्ड-क्लॉज़-से-बदलें/) के बाद** जब इसने समान परिणामों वाले कई गार्ड क्लॉज़ उत्पन्न किए हों।

## कब उपयोग न करें

- **जब जाँचें वास्तव में स्वतंत्र कारण हैं जो आज संयोग से एक परिणाम साझा करते हैं।** अगर “basic किरायों के लिए कोई refund नहीं” और “fraud hold के अंतर्गत कोई refund नहीं” के अलग होने की संभावना है (एक जल्द ही एक आंशिक credit return कर सकता है, दूसरा एक error), तो उन्हें मिलाना उन नियमों को जोड़ता है जिन्हें फिर से अलग करना होगा। Fowler भी यह बात कहते हैं: refactoring बताती है कि जाँचें एक चीज़ हैं, इसलिए इसका उपयोग केवल तभी करें जब वे हों।
- **जब हर जाँच को एक अलग संदेश या error की ज़रूरत है।** अगर caller को जानने की ज़रूरत है कि refund शून्य क्यों है, तो अलग जाँचें जो हर एक कुछ विशिष्ट return या throw करती हैं सही संरचना हैं। validation जो एक उपयोगकर्ता को हर विफलता रिपोर्ट करता है क्लासिक उदाहरण है।
- **जब एक शर्त के side effects हैं जिन्हें आप अलग नहीं कर सकते,** जैसे एक जाँच जो एक audit event भी दर्ज करती है। short-circuiting बाद की शर्तों के लिए side effect को छोड़ देगा।
- **जब संयुक्त expression अलग जाँचों से पढ़ने में कठिन हो जाता है।** मिश्रित चिंताओं के पार `||` के साथ जुड़ी दस शर्तें एक सुधार नहीं है। पहले उन्हें दो या तीन नामित predicates में समूहित करें, फिर उन्हें मिलाएँ।
- **जब एक nested conditional का बाहरी block अन्य काम करता है।** इसे `&&` के साथ आंतरिक शर्त में मिलाना व्यवहार बदलेगा।

## उलटी रीफ़ैक्टरिंग

Fowler एक उलटा नाम नहीं देते। व्यवहार में, एक संयुक्त शर्त को वापस अलग जाँचों में विभाजित करना वह है जो आप करते हैं जब कारणों को अलग परिणामों की ज़रूरत होने लगती है, जो एक catalog refactoring के बजाय सामान्य feature काम है।

## संबंधित पैटर्न

- [कंडीशनल को विघटित करें](../कंडीशनल-को-विघटित-करें/): एक अकेली जटिल शर्त और इसकी branches को नाम देता है; अक्सर समेकन के ठीक बाद लागू।
- [नेस्टेड कंडीशनल को गार्ड क्लॉज़ से बदलें](../नेस्टेड-कंडीशनल-को-गार्ड-क्लॉज़-से-बदलें/): nesting को समतल करता है जहाँ बाहरी blocks वास्तविक काम करते हैं; इसके guard clauses समेकन के लगातार उम्मीदवार हैं।
- [फ़ंक्शन निकालें](../फ़ंक्शन-निकालें/): वह कदम जो संयुक्त शर्त को एक नामित नियम में बदलता है।
- [क्वेरी को मॉडिफ़ायर से अलग करें](../क्वेरी-को-मॉडिफ़ायर-से-अलग-करें/): शर्तों से side effects हटाता है ताकि उन्हें सुरक्षित रूप से मिलाया जा सके।
- [डुप्लिकेट कोड](../डुप्लिकेट-कोड/): दोहराए समान जल्दी returns दोहराव का एक छोटा रूप हैं।
- [कंडीशनल जटिलता](../कंडीशनल-जटिलता/): उलझे निर्णय तर्क की व्यापक smell।
- [एरो कोड](../एरो-कोड/): गहरा nested आकार जिसे इस refactoring का `&&` रूप समतल कर सकता है।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018। अध्याय 10, “Simplifying Conditional Logic”। <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, “Consolidate Conditional Expression”, Refactoring catalog, refactoring.com। <https://refactoring.com/catalog/consolidateConditionalExpression.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, पहला संस्करण (Kent Beck, John Brant, William Opdyke, और Don Roberts के साथ), Addison-Wesley, 1999। मूल प्रविष्टि, अब सेवानिवृत्त Consolidate Duplicate Conditional Fragments के साथ।
- Steve McConnell, *Code Complete*, दूसरा संस्करण, Microsoft Press, 2004। अध्याय 19, “General Control Issues”, boolean expressions को सरल बनाने पर।
- Robert C. Martin, *Clean Code: A Handbook of Agile Software Craftsmanship*, Prentice Hall, 2008। वर्णनात्मक नामों के पीछे conditionals को encapsulate करने पर।
- Wikipedia, “Short-circuit evaluation”। <https://en.wikipedia.org/wiki/Short-circuit_evaluation>
- Wikipedia, “De Morgan's laws”। <https://en.wikipedia.org/wiki/De_Morgan%27s_laws>
- MDN Web Docs, “Logical OR (||)”। <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/Logical_OR>
