---
title: वेरिएबल निकालें
slug: वेरिएबल-निकालें
category: refactorings
kind: refactoring
summary: एक जटिल अभिव्यक्ति, या उसके एक अर्थपूर्ण भाग, को एक स्थानीय variable को assign करके और उसके स्थान पर variable का उपयोग करके एक नाम दें।
aliases:
  - वेरिएबल निकालें
  - व्याख्यात्मक वेरिएबल प्रस्तुत करें
  - व्याख्यात्मक वेरिएबल
  - Extract Variable
  - Introduce Explaining Variable
  - Explaining Variable
tags:
  - refactoring
  - readability
  - expressions
  - naming
related:
  - वेरिएबल-इनलाइन-करें
  - फ़ंक्शन-निकालें
  - टेम्प-को-क्वेरी-से-बदलें
  - कंडीशनल-को-विघटित-करें
  - मैजिक-लिटरल-बदलें
  - वेरिएबल-विभाजित-करें
  - टिप्पणियाँ
  - रहस्यमय-नाम
---
# वेरिएबल निकालें

## सारांश

Extract Variable एक अभिव्यक्ति लेता है जिसे पढ़ना कठिन है, या उसका एक टुकड़ा, और इसे एक स्थानीय variable को assign करता है जिसका नाम कहता है कि अभिव्यक्ति का क्या मतलब है। मूल अभिव्यक्ति फिर variable से बदल दी जाती है। यह सबसे छोटी नामकरण refactoring है: यह कोई नया function नहीं जोड़ती, कोई interface नहीं बदलती, और पूरी तरह एक scope के अंदर रहती है। Martin Fowler की *Refactoring* के पहले संस्करण ने इसे Introduce Explaining Variable कहा, और Kent Beck की *Tidy First?* उसी चाल को “Explaining Variables” कहती है।

## प्रेरणा

अभिव्यक्तियाँ बढ़ती हैं। एक शर्त जो `order.total > 0` के रूप में शुरू हुई एक currency जाँच, एक ग्राहक flag, और एक तिथि तुलना उठाती है, और जल्द ही यह nested कोष्ठकों के साथ दो पंक्तियाँ भर देती है। कोड अभी भी काम करता है, लेकिन हर पाठक को इसे अंदर से बाहर parse करना और टुकड़ों को अपने दिमाग़ में रखना पड़ता है। एक स्थानीय variable आपको हर टुकड़े को नाम देने देता है, ताकि पाठक पहले अर्थ और दूसरे अंकगणित देखे।

लाभ व्यावहारिक हैं:

- **नाम टिप्पणियों को बदलते हैं।** एक timestamp घटाव के ऊपर `// at least two hours' notice` जैसी एक टिप्पणी होने की प्रतीक्षा में एक variable नाम है। एक टिप्पणी के विपरीत, एक नाम चुपचाप पुराना नहीं हो सकता, क्योंकि यह उसी कोड पर बैठता है जिसका यह वर्णन करता है। [टिप्पणियाँ](../टिप्पणियाँ/) देखें।
- **debugging आसान होती है।** एक नामित मध्यवर्ती मान कुछ ऐसा है जिसे आप एक debugger में निरीक्षण, log, या उस पर एक breakpoint set कर सकते हैं। एक call के अंदर दबी एक उप-अभिव्यक्ति नहीं।
- **एक नियम की संरचना दृश्य हो जाती है।** एक बार एक शर्त के भागों के नाम हों, अंतिम पंक्ति उस नियम की तरह पढ़ती है जिसे एक product manager कहेगा: “पर्याप्त सूचना है, और क्षमता है, और ग्राहक के अनुमत घंटों के भीतर है”।
- **यह आगे की refactoring की तैयारी करता है।** एक नामित मान को बाद में [टेम्प को क्वेरी से बदलें](../टेम्प-को-क्वेरी-से-बदलें/) या [फ़ंक्शन निकालें](../फ़ंक्शन-निकालें/) के साथ एक function में बढ़ाना आसान है, और आपने जो नाम चुना वह function का नाम बन जाता है।

*Refactoring* के दूसरे संस्करण में Fowler का मार्गदर्शन एक उपयोगी प्रश्न जोड़ता है: अर्थ कितना व्यापक है? अगर नाम केवल इस function के अंदर अर्थपूर्ण है, तो एक स्थानीय variable सही scope है। अगर वही अवधारणा कहीं और मायने रखती है (class, module, domain), तो इसके बजाय एक function निकालें ताकि अन्य कोड भी नाम का उपयोग कर सके। Extract Variable सही उपकरण है जब आप जो स्पष्टता चाहते हैं वह स्थानीय है।

वही तर्क literals को कवर करता है। एक शर्त में एक ख़ाली `7_200_000` अपठनीय है; `minimumNoticeMs` नहीं। जब मान एक गणना किए गए मध्यवर्ती के बजाय domain का एक स्थिरांक है, तो संबंधित चाल [मैजिक लिटरल बदलें](../मैजिक-लिटरल-बदलें/) है, जो आमतौर पर इसे एक module-स्तरीय स्थिरांक तक उठाती है।

## प्रक्रिया

1. **जाँचें कि अभिव्यक्ति के कोई side effects नहीं हैं।** इसे निकालना बदलता है कि इसका मूल्यांकन कब होता है: एक बार, घोषणा के बिंदु पर, हर उपयोग पर inline के बजाय। यह शुद्ध अभिव्यक्तियों के लिए सुरक्षित है। स्थिति लिखने, एक घड़ी पढ़ने, या network को call करने वाली किसी भी चीज़ के लिए, पहले सोचें।
2. **जाँचें कि मूल्यांकन बिना शर्त है।** `a && b`, `a ?? b`, `a || b`, या `cond ? b : c` में, [short-circuit evaluation](https://en.wikipedia.org/wiki/Short-circuit_evaluation) के कारण दाईं ओर का भाग कभी नहीं चल सकता। अगर आप `b` को अभिव्यक्ति के ऊपर एक variable में निकालते हैं, तो यह हमेशा चलता है, जो throw कर सकता है (उदाहरण के लिए, `undefined` की एक property पढ़ना) या काम बर्बाद कर सकता है। या तो निकाली गई अभिव्यक्ति में guard रखें, या optional chaining का उपयोग करें, या इसके बजाय एक function निकालें।
3. **एक अपरिवर्तनीय variable घोषित करें और इसे अभिव्यक्ति की एक प्रति assign करें।** TypeScript में, `const` का उपयोग करें। एक नाम चुनें जो बताए कि domain में मान का क्या मतलब है, न कि इसकी गणना कैसे होती है।
4. **मूल अभिव्यक्ति को variable से बदलें।** अगर वही अभिव्यक्ति scope में एक से अधिक बार दिखती है, तो हर घटना को बदलें।
5. **परीक्षण करें।**

कई editors चरण 3 और 4 को स्वचालित करते हैं। Visual Studio Code में, अभिव्यक्ति चुनें और refactoring menu से “Extract to constant in enclosing scope” चुनें; TypeScript language सर्विस दोहराई घटनाओं को बदलने की पेशकश भी करेगी। उत्पन्न variable का नाम तुरंत बदलें, क्योंकि tool अर्थ का अनुमान नहीं लगा सकता।

## उदाहरण

यहाँ एक delivery scheduling सर्विस से एक जाँच है। यह तय करती है कि क्या एक ग्राहक एक delivery slot book कर सकता है।

```typescript
type CustomerTier = "standard" | "premium";

interface Customer {
  id: string;
  tier: CustomerTier;
}

interface DeliverySlot {
  id: string;
  start: Date;
  capacity: number;
  bookedOrderIds: string[];
}

export function canBook(customer: Customer, slot: DeliverySlot, now: Date): boolean {
  return (
    slot.start.getTime() - now.getTime() >= 2 * 60 * 60 * 1000 &&
    slot.capacity - slot.bookedOrderIds.length > 0 &&
    (customer.tier === "premium" ||
      (slot.start.getUTCHours() >= 8 && slot.start.getUTCHours() < 20))
  );
}
```

यह सही है, और इसे समझने में एक मिनट लगता है। पाठक को पता लगाना पड़ता है कि पहली पंक्ति एक सूचना अवधि है, कि दूसरी शेष क्षमता है, और कि तीसरी है “premium ग्राहक कोई भी घंटा book कर सकते हैं; बाक़ी सभी केवल मानक घंटों के दौरान”।

**चरण 1: सूचना अवधि को नाम दें।** अभिव्यक्ति `2 * 60 * 60 * 1000` एक magic number है, और घटाव एक lead time है। दोनों शुद्ध हैं, इसलिए निकासी सुरक्षित है। स्थिरांक business की एक नीति है, इसलिए यह module scope में चला जाता है; lead time केवल इस function में मायने रखता है, इसलिए यह स्थानीय रहता है।

```typescript
const MINIMUM_NOTICE_MS = 2 * 60 * 60 * 1000;

export function canBook(customer: Customer, slot: DeliverySlot, now: Date): boolean {
  const leadTimeMs = slot.start.getTime() - now.getTime();
  return (
    leadTimeMs >= MINIMUM_NOTICE_MS &&
    slot.capacity - slot.bookedOrderIds.length > 0 &&
    (customer.tier === "premium" ||
      (slot.start.getUTCHours() >= 8 && slot.start.getUTCHours() < 20))
  );
}
```

**चरण 2: हर clause को नाम दें।** `&&` का हर शीर्ष-स्तरीय operand एक नाम वाला boolean बन जाता है जो एक तथ्य के रूप में पढ़ता है। यहाँ सभी operands सस्ते और शुद्ध हैं, इसलिए उनका उत्सुकता से मूल्यांकन हानिरहित है।

**चरण 3: आंतरिक नियम को नाम दें।** घंटा जाँच केवल तभी उपयोग होती है जब ग्राहक premium नहीं है। `withinStandardHours` को निकालना इसका premium ग्राहकों के लिए भी मूल्यांकन करता है, जो यहाँ ठीक है क्योंकि यह दो integer तुलनाएँ हैं। ध्यान दें कि `slot.start.getUTCHours()` की गणना दो बार हुई थी; निकासी उस दोहराव को भी हटाती है।

**बाद में:**

```typescript
const MINIMUM_NOTICE_MS = 2 * 60 * 60 * 1000;
const STANDARD_HOURS_START_UTC = 8;
const STANDARD_HOURS_END_UTC = 20;

export function canBook(customer: Customer, slot: DeliverySlot, now: Date): boolean {
  const leadTimeMs = slot.start.getTime() - now.getTime();
  const hasEnoughNotice = leadTimeMs >= MINIMUM_NOTICE_MS;

  const remainingCapacity = slot.capacity - slot.bookedOrderIds.length;
  const hasCapacity = remainingCapacity > 0;

  const startHourUtc = slot.start.getUTCHours();
  const withinStandardHours =
    startHourUtc >= STANDARD_HOURS_START_UTC && startHourUtc < STANDARD_HOURS_END_UTC;
  const hourAllowed = customer.tier === "premium" || withinStandardHours;

  return hasEnoughNotice && hasCapacity && hourAllowed;
}
```

और उपयोग, जो अपरिवर्तित है:

```typescript
const slot: DeliverySlot = {
  id: "SLOT-0915",
  start: new Date("2026-05-04T21:00:00Z"),
  capacity: 12,
  bookedOrderIds: ["ORD-1", "ORD-2"],
};

const now = new Date("2026-05-04T09:00:00Z");
console.log(canBook({ id: "C-17", tier: "standard" }, slot, now)); // false: outside standard hours
console.log(canBook({ id: "C-42", tier: "premium" }, slot, now)); // true
```

return पंक्ति अब शब्दों में business नियम बताती है। अगर कोई पूछता है “यह ग्राहक book क्यों नहीं कर सका?”, तो आप तीन booleans को log कर सकते हैं और सेकंडों में उत्तर दे सकते हैं।

**कहाँ रुकें।** `remainingCapacity` slot की एक property है, इस booking जाँच की नहीं। inventory reports और admin dashboard को भी शायद इसकी ज़रूरत है। यह Fowler का “व्यापक अर्थ” संकेत है: अगला कदम इसे [फ़ंक्शन निकालें](../फ़ंक्शन-निकालें/) या [टेम्प को क्वेरी से बदलें](../टेम्प-को-क्वेरी-से-बदलें/) के साथ slot पर एक function या एक getter में बदलना है, ताकि हर caller एक परिभाषा साझा करे।

**एक guarded clause, ग़लत और सही किया गया।** मान लीजिए slot में एक वैकल्पिक `zone?: { surchargeCents: number }` था और नियम `slot.zone !== undefined && slot.zone.surchargeCents === 0` पढ़ता था। `&&` के ऊपर `const noSurcharge = slot.zone.surchargeCents === 0` निकालना guard तोड़ता है: `strict` के तहत compiler इसे अस्वीकार करता है क्योंकि `slot.zone` undefined हो सकता है, और सादे JavaScript में यह run time पर throw करेगा। guard को निकाली गई अभिव्यक्ति के अंदर रखें, उदाहरण के लिए `const noSurcharge = slot.zone?.surchargeCents === 0`। TypeScript की strict null जाँचें इनमें से अधिकांश ग़लतियों को पकड़ती हैं, जो `strict` चालू रखने का एक और कारण है।

## कब उपयोग करें

- **जब आपको एक अभिव्यक्ति को समझने के लिए पार्स करना पड़ता है।** अगर आप ख़ुद को मानसिक रूप से भागों का नामकरण करते पाते हैं, तो नाम लिख दें।
- **जब एक टिप्पणी एक अभिव्यक्ति के भाग को समझाती है।** टिप्पणी को एक वेरिएबल नाम में बदलें और टिप्पणी हटाएँ।
- **जब एक लंबी शर्त कई स्वतंत्र तथ्यों को मिलाती है।** हर तथ्य को एक बूलियन के रूप में नाम दें, फिर नामों को मिलाएँ। फ़ंक्शन-स्तरीय संस्करण के लिए [कंडीशनल को विघटित करें](../कंडीशनल-को-विघटित-करें/) देखें।
- **जब वही उप-अभिव्यक्ति एक फ़ंक्शन में एक से अधिक बार दिखती है।** एक वेरिएबल दोहराव और प्रतियों के अलग बहने का जोखिम हटाता है।
- **जब आपको एक मध्यवर्ती मान को डीबग या लॉग करने की ज़रूरत हो।** एक नामित वेरिएबल आपको ब्रेकपॉइंट रखने के लिए कहीं देता है।
- **एक फ़ंक्शन निकालने की ओर पहले कदम के रूप में।** मान को स्थानीय रूप से नाम देना आपको एक व्यापक अमूर्तन के लिए प्रतिबद्ध होने से पहले नाम का परीक्षण करने देता है।

## कब उपयोग न करें

- **जब अभिव्यक्ति पहले से स्पष्ट है।** `const isEmpty = items.length === 0;` के बाद `if (isEmpty)` अर्थ जोड़े बिना एक पंक्ति जोड़ता है। सादी अभिव्यक्ति पसंद करें।
- **जब अर्थ इस function से परे मायने रखता है।** अगर अन्य कोड को वही अवधारणा चाहिए, तो एक स्थानीय variable इसे छिपाता है। इसके बजाय [फ़ंक्शन निकालें](../फ़ंक्शन-निकालें/) या [टेम्प को क्वेरी से बदलें](../टेम्प-को-क्वेरी-से-बदलें/) का उपयोग करें, ताकि नाम साझा हो।
- **जब निकासी एक guard या short circuit को विफल करेगी।** `&&`, `||`, `??`, या एक ternary branch के दाईं ओर को अभिव्यक्ति के ऊपर ले जाना इसे बिना शर्त चलाता है। अगर यह throw कर सकता है, महँगा है, या इसके side effects हैं, तो एक function निकालें या इसे inline रखें।
- **जब अभिव्यक्ति के side effects हैं या यह समय पर निर्भर करती है।** `Date.now()` या `queue.shift()` को निकालना बदलता है कि यह कितनी बार और कब चलता है। कभी-कभी यह ठीक वही है जो आप चाहते हैं (एक संगत timestamp), लेकिन जानबूझकर तय करें।
- **जब आप अभिव्यक्ति से बेहतर नाम नहीं खोज सकते।** `tmp`, `result2`, या `value` नामक एक variable शोर है। [रहस्यमय नाम](../रहस्यमय-नाम/) देखें।
- **जब function लंबा है और variable को जहाँ set किया गया वहाँ से दूर पढ़ा जाएगा।** एक लंबे function में कई locals बाद में छोटे functions की निकासी को कठिन बनाते हैं। पहले [लंबा फ़ंक्शन](../लंबा-फ़ंक्शन/) ठीक करें, या queries पसंद करें।

## उलटी रीफ़ैक्टरिंग

[वेरिएबल इनलाइन करें](../वेरिएबल-इनलाइन-करें/) उलटा है। यह एक variable को उस अभिव्यक्ति से बदलता है जिसे यह रखता है, जो सही चाल है जब नाम अभिव्यक्ति से अधिक कुछ नहीं कहता, या जब variable किसी अन्य refactoring के रास्ते में है। कोड के एक टुकड़े को समझने के लिए एक variable निकालना और फिर एक बेहतर संरचना दिखने पर इसे फिर से inline करना सामान्य है।

## संबंधित पैटर्न

- [वेरिएबल इनलाइन करें](../वेरिएबल-इनलाइन-करें/): उलटा; एक variable हटाएँ जो अर्थ नहीं जोड़ता।
- [फ़ंक्शन निकालें](../फ़ंक्शन-निकालें/): बड़ा भाई-बहन, जब अर्थ एक function से व्यापक है या तर्क अपने परीक्षणों का हक़दार है।
- [टेम्प को क्वेरी से बदलें](../टेम्प-को-क्वेरी-से-बदलें/): एक निकाले गए variable को एक function में बदलता है ताकि अन्य कोड वही नाम उपयोग कर सके।
- [कंडीशनल को विघटित करें](../कंडीशनल-को-विघटित-करें/): एक शर्त और उसकी branches के लिए functions निकालता है; Extract Variable हल्का स्थानीय संस्करण है।
- [मैजिक लिटरल बदलें](../मैजिक-लिटरल-बदलें/): एक गणना की गई अभिव्यक्ति के बजाय एक स्थिर मान को नाम देता है।
- [वेरिएबल विभाजित करें](../वेरिएबल-विभाजित-करें/): जब एक variable बारी-बारी से कई अर्थ रखता है, तो हर अर्थ को अपना variable दें।
- [टिप्पणियाँ](../टिप्पणियाँ/): एक अभिव्यक्ति को समझाने वाली एक टिप्पणी अक्सर भेष में एक व्याख्यात्मक variable है।
- [रहस्यमय नाम](../रहस्यमय-नाम/): वह smell जिसे एक बुरी तरह चुना variable नाम प्रस्तुत करता है।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018। अध्याय 6 Extract Variable और इसके उलटे, Inline Variable को कवर करता है। <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, “Extract Variable”, Refactoring catalog, refactoring.com। <https://refactoring.com/catalog/extractVariable.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, पहला संस्करण (Kent Beck, John Brant, William Opdyke, और Don Roberts के साथ), Addison-Wesley, 1999। मूल “Introduce Explaining Variable” प्रविष्टि।
- Kent Beck, *Tidy First? A Personal Exercise in Empirical Software Design*, O'Reilly Media, 2023। “Explaining Variables” और “Explaining Constants” tidyings।
- Kent Beck, *Implementation Patterns*, Addison-Wesley, 2007। स्थानीय variables और उन्हें उनकी भूमिका के लिए नाम देने पर चर्चा करता है।
- Steve McConnell, *Code Complete*, दूसरा संस्करण, Microsoft Press, 2004। अध्याय 11, “The Power of Variable Names”, और अच्छी तरह नामित variables के साथ जटिल boolean अभिव्यक्तियों को सरल बनाने की चर्चा।
- Robert C. Martin, *Clean Code: A Handbook of Agile Software Craftsmanship*, Prentice Hall, 2008। अध्याय 2, “Meaningful Names”।
- Visual Studio Code दस्तावेज़ीकरण, “Refactoring”, TypeScript और JavaScript के लिए Extract to constant सहित। <https://code.visualstudio.com/docs/editing/refactoring>
- Wikipedia, “Short-circuit evaluation”, तार्किक operators के operands निकालते समय मूल्यांकन-क्रम ख़तरे के लिए। <https://en.wikipedia.org/wiki/Short-circuit_evaluation>
