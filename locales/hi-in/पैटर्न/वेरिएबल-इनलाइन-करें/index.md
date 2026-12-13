---
title: वेरिएबल इनलाइन करें
slug: वेरिएबल-इनलाइन-करें
category: refactorings
kind: refactoring
summary: एक स्थानीय variable के संदर्भों को उसे assign की गई अभिव्यक्ति से बदलें, फिर variable हटाएँ, जब उसका नाम अभिव्यक्ति से अधिक कुछ नहीं कहता।
aliases:
  - वेरिएबल इनलाइन करें
  - अस्थायी इनलाइन करें
  - Inline Variable
  - Inline Temp
tags:
  - refactoring
  - readability
  - expressions
  - local-variables
related:
  - वेरिएबल-निकालें
  - फ़ंक्शन-इनलाइन-करें
  - टेम्प-को-क्वेरी-से-बदलें
  - वेरिएबल-विभाजित-करें
  - फ़ंक्शन-निकालें
  - रहस्यमय-नाम
  - लंबा-फ़ंक्शन
---
# वेरिएबल इनलाइन करें

## सारांश

Inline Variable एक स्थानीय variable के हर उपयोग को उस अभिव्यक्ति से बदलता है जो उसे assign की गई थी और फिर variable हटाता है। आप इसका उपयोग तब करते हैं जब variable का नाम कुछ भी संप्रेषित नहीं करता जो अभिव्यक्ति पहले से नहीं कहती, या जब variable [फ़ंक्शन निकालें](../फ़ंक्शन-निकालें/) जैसी किसी अन्य refactoring के रास्ते में आता है। यह [वेरिएबल निकालें](../वेरिएबल-निकालें/) का उलटा है। Martin Fowler की *Refactoring* के पहले संस्करण ने इसे Inline Temp कहा, क्योंकि ऐसे variables आमतौर पर अस्थायी होते हैं।

## प्रेरणा

स्थानीय variables सस्ते हैं, और चीज़ों को नाम देना आमतौर पर अच्छा है। लेकिन कुछ variables शोर हैं। `const status = response.status; if (status === 404)` एक नाम प्रस्तुत करता है जो उस अभिव्यक्ति के समान है जिसे यह रखता है। `const result = computeTotal(order); return result;` मान को एक नाम देता है जिसका मतलब है “वह चीज़ जिसे मैं return करने वाला हूँ”, जो `return` keyword पहले से कहता है। हर ऐसा variable पढ़ने के लिए एक और पंक्ति है, दिमाग़ में रखने के लिए एक और नाम, और एक और स्थान जहाँ एक बाद का संपादन ग़लती से कुछ पुनः assign या shadow कर सकता है।

एक variable inline करने के दो व्यापक कारण हैं:

- **नाम कुछ नहीं जोड़ता।** जब अभिव्यक्ति छोटी है और इसका अर्थ स्पष्ट है, तो एक variable एक अतिरिक्त छलांग है। `order.isPriority` उतना ही पठनीय है जितना `isPriority`, और property access पहले से एक नाम है। `result`, `tmp`, `data`, या अभिव्यक्ति की एक लगभग-प्रति नामक variables सामान्य संदिग्ध हैं; [रहस्यमय नाम](../रहस्यमय-नाम/) देखें।
- **variable किसी अन्य refactoring को रोकता है।** locals वे हैं जो [फ़ंक्शन निकालें](../फ़ंक्शन-निकालें/) को अजीब बनाते हैं। पाँच स्थानीय variables पढ़ने वाले एक टुकड़े को निकाले जाने पर पाँच parameters चाहिए। अगर उनमें से कुछ locals एक parameter पर एक अभिव्यक्ति के लिए बस aliases हैं, तो उन्हें inline करना उन चीज़ों की सूची को छोटा करता है जिन्हें नए function को प्राप्त करना है। Fowler इस कारण से Inline Variable को [टेम्प को क्वेरी से बदलें](../टेम्प-को-क्वेरी-से-बदलें/) के साथ जोड़ते हैं: दोनों locals हटाते हैं ताकि आसपास के कोड को अधिक आसानी से विभाजित किया जा सके।

Kent Beck *Tidy First?* में पठनीयता के बारे में एक संबंधित बात कहते हैं: tidyings दोनों दिशाओं में चलती हैं। कभी-कभी आप एक व्याख्यात्मक variable जोड़ते हैं, कभी-कभी आप एक हटाते हैं, और परीक्षण हमेशा यह है कि क्या अगला पाठक कोड को तेज़ी से समझता है।

Inline Variable एक विशुद्ध स्थानीय बदलाव है। यह कभी callers को प्रभावित नहीं करता, यह कोई interface नहीं बदलता, और अच्छे tool समर्थन वाली एक statically typed भाषा में यह लगभग उतना ही सुरक्षित है जितनी एक refactoring हो सकती है। अधिकांश जोखिम एक प्रश्न में है: क्या उपयोग के बिंदु पर अभिव्यक्ति का मूल्यांकन वही मान उत्पन्न करता है जो इसने घोषणा के बिंदु पर उत्पन्न किया?

## प्रक्रिया

1. **जाँचें कि दाईं ओर के भाग के कोई side effects नहीं हैं और यह स्थिर है।** अभिव्यक्ति का मूल्यांकन हर उस स्थान पर होगा जहाँ variable का उपयोग हुआ था, संभवतः कई बार, और संभवतः पहले से बाद में। यह सुरक्षित है जब अभिव्यक्ति [referentially transparent](https://en.wikipedia.org/wiki/Referential_transparency) है, जैसे एक object पर एक property पढ़ना जिसे कुछ भी mutate नहीं करता या एक शुद्ध गणना। यह असुरक्षित है एक function के लिए जो स्थिति mutate करता है, एक घड़ी पढ़ता है (`Date.now()`), एक identifier उत्पन्न करता है (`crypto.randomUUID()`), एक network call करता है, या एक promise की प्रतीक्षा करता है।
2. **जाँचें कि inputs घोषणा और उपयोग के बीच नहीं बदलते।** अगर variable `cart.items.length` पकड़ता है और कोड फिर variable पढ़ने से पहले `cart.items` में push करता है, तो inline करना मान बदलता है। बीच में assignments और mutate करने वाली calls देखें।
3. **अगर variable पहले से अपरिवर्तनीय नहीं है, तो इसे ऐसा बनाएँ और परीक्षण करें।** TypeScript में, `let` को `const` में बदलें। अगर compiler शिकायत करता है, तो variable एक से अधिक बार assign होता है, और आपको पहले [वेरिएबल विभाजित करें](../वेरिएबल-विभाजित-करें/) चाहिए, या यह एक उम्मीदवार नहीं है।
4. **पहले संदर्भ को दाईं ओर के भाग से बदलें।** इसे कोष्ठकों में लपेटें अगर operator प्राथमिकता नई स्थिति में इसका अर्थ बदल सकती है (उदाहरण के लिए, `a + b` को `x * total` में inline करना)।
5. **परीक्षण करें।**
6. **हर शेष संदर्भ के लिए दोहराएँ।**
7. **घोषणा और assignment हटाएँ।** फिर से परीक्षण करें।

editors इसका अधिकांश स्वचालित कर सकते हैं। TypeScript के हाल के संस्करण एक “Inline variable” code action के साथ आते हैं, जो Visual Studio Code और TypeScript language सर्विस का उपयोग करने वाले अन्य editors में उपलब्ध है, और JetBrains IDEs में वर्षों से एक समकक्ष है। tool कोष्ठकों और संदर्भों को संभालता है; आपको अभी भी side effects और mutation का आकलन करना होगा, जिन्हें tool नहीं देख सकता।

## उदाहरण

यहाँ एक payment सर्विस से एक function है जो तय करता है कि क्या एक card payment को एक मैनुअल समीक्षा की ज़रूरत है।

```typescript
interface Payment {
  id: string;
  amountCents: number;
  currency: "USD" | "EUR" | "GBP";
  cardCountry: string;
  billingCountry: string;
  customerAgeDays: number;
}

const HIGH_VALUE_THRESHOLD_CENTS = 100_000;
const NEW_CUSTOMER_DAYS = 30;

export function needsManualReview(payment: Payment): boolean {
  const amount = payment.amountCents;
  const cardCountry = payment.cardCountry;
  const billingCountry = payment.billingCountry;
  const countryMismatch = cardCountry !== billingCountry;
  const isHighValue = amount >= HIGH_VALUE_THRESHOLD_CENTS;
  const age = payment.customerAgeDays;
  const isNewCustomer = age < NEW_CUSTOMER_DAYS;
  const result = isHighValue && (countryMismatch || isNewCustomer);
  return result;
}
```

इनमें से कुछ variables नियम को समझाते हैं: `countryMismatch`, `isHighValue`, और `isNewCustomer` उन तथ्यों को नाम देते हैं जिन्हें अंतिम अभिव्यक्ति मिलाती है। अन्य बस एक property को एक छोटे नाम में कॉपी करते हैं (`amount`, `cardCountry`, `billingCountry`, `age`), और `result` केवल return होने के लिए मौजूद है।

**चरण 1: aliases को inline करें।** हर alias `payment` की एक property पढ़ता है, एक सादा object जिसे इस function में कुछ भी mutate नहीं करता। reads शुद्ध और स्थिर हैं, इसलिए हर संदर्भ को property access से बदलें और घोषणा हटाएँ।

```typescript
export function needsManualReview(payment: Payment): boolean {
  const countryMismatch = payment.cardCountry !== payment.billingCountry;
  const isHighValue = payment.amountCents >= HIGH_VALUE_THRESHOLD_CENTS;
  const isNewCustomer = payment.customerAgeDays < NEW_CUSTOMER_DAYS;
  const result = isHighValue && (countryMismatch || isNewCustomer);
  return result;
}
```

ध्यान दें कि `payment.amountCents` `amount` से स्पष्ट है: यह इकाई ले जाता है, जिसे alias ने गिरा दिया था।

**चरण 2: return variable को inline करें।** `result` एक बार assign होता है और तुरंत return होता है।

```typescript
export function needsManualReview(payment: Payment): boolean {
  const countryMismatch = payment.cardCountry !== payment.billingCountry;
  const isHighValue = payment.amountCents >= HIGH_VALUE_THRESHOLD_CENTS;
  const isNewCustomer = payment.customerAgeDays < NEW_CUSTOMER_DAYS;
  return isHighValue && (countryMismatch || isNewCustomer);
}
```

हम यहाँ रुकते हैं। तीन शेष variables [वेरिएबल निकालें](../वेरिएबल-निकालें/) के अर्थ में व्याख्यात्मक variables हैं: हर एक एक तथ्य को नाम देता है जिसके बारे में business बात करता है, और उन्हें inline करना तुलनाओं को वापस एक घनी पंक्ति में डाल देगा।

```typescript
const flagged = needsManualReview({
  id: "PAY-88123",
  amountCents: 245_000,
  currency: "USD",
  cardCountry: "BR",
  billingCountry: "US",
  customerAgeDays: 400,
});
console.log(flagged); // true: high value with a country mismatch
```

**जब inline करना एक bug होगा।** उसी सर्विस से इस टुकड़े पर विचार करें:

```typescript
interface AuditEvent {
  id: string;
  occurredAt: number;
  paymentId: string;
  action: "authorized" | "captured";
}

declare function auditLog(event: AuditEvent): void;
declare function sendToProcessor(paymentId: string, idempotencyKey: string): Promise<void>;

export async function capture(payment: Payment): Promise<void> {
  const idempotencyKey = crypto.randomUUID();
  const capturedAt = Date.now();
  await sendToProcessor(payment.id, idempotencyKey);
  auditLog({ id: idempotencyKey, occurredAt: capturedAt, paymentId: payment.id, action: "captured" });
}
```

`idempotencyKey` को inline करना दो अलग identifiers उत्पन्न करेगा, इसलिए audit record अब processor को भेजे गए अनुरोध से मेल नहीं खाएगा, और एक retry अपनी [idempotence](https://en.wikipedia.org/wiki/Idempotence) गारंटी खो देगा। `capturedAt` को inline करना network call से पहले के बजाय उसके बाद का समय दर्ज करेगा। दोनों variables उम्मीदवारों जैसे दिखते हैं (एकल assignment, सरल अभिव्यक्ति) और दोनों को रहना चाहिए। यह वह निर्णय है जो tool आपके लिए नहीं ले सकता।

## कब उपयोग करें

- **जब वेरिएबल एक छोटी, स्पष्ट अभिव्यक्ति के लिए एक उपनाम है।** `order.customerId` को `customerId` में कॉपी करना शायद ही कभी मदद करता है; प्रॉपर्टी एक्सेस पहले से मान को नाम देता है।
- **जब एक वेरिएबल केवल तुरंत रिटर्न होने या आगे पास होने के लिए मौजूद है।** `const result = f(); return result;` एक पंक्ति बहुत अधिक है।
- **जब एक वेरिएबल एक्सट्रैक्ट फ़ंक्शन के रास्ते में है।** पैरामीटर के उपनाम वाले लोकल को इनलाइन करें ताकि निकाले गए फ़ंक्शन को कम इनपुट चाहिए।
- **जब वेरिएबल का नाम अभिव्यक्ति से बदतर है।** `invoice.dueDate < today` जैसी एक अभिव्यक्ति `flag` या `check` नामक एक वेरिएबल से बेहतर है।
- **जब किसी अन्य रीफ़ैक्टरिंग के बाद सफ़ाई कर रहे हों।** तर्क को कहीं और ले जाना अक्सर एक वेरिएबल पीछे छोड़ता है जो एक बार उपयोग किए गए कॉल परिणाम को रखता है; इसे इनलाइन करें।
- **जब एक एक्सट्रैक्ट वेरिएबल को पूर्ववत कर रहे हों जिसने मदद नहीं की।** अगर निकाला गया नाम अभिव्यक्ति से स्पष्ट नहीं निकला, तो अभिव्यक्ति को वापस रखें।

## कब उपयोग न करें

- **जब अभिव्यक्ति के side effects हैं या यह अनिश्चित है।** calls जो स्थिति mutate करती हैं, घड़ी पढ़ती हैं, यादृच्छिक मान उत्पन्न करती हैं, या input और output करती हैं, उन्हें ठीक एक बार, उसी स्थान पर चलना चाहिए जहाँ वे पहले चलीं।
- **जब inputs घोषणा और उपयोग के बीच बदलते हैं।** एक mutation से पहले लिया गया एक snapshot उसके बाद पढ़ी गई अभिव्यक्ति से एक अलग मान है।
- **जब variable एक अर्थपूर्ण तथ्य को नाम देता है।** अगर नाम एक business अवधारणा बताता है (`isOverdue`, `remainingCapacity`), तो यह काम कर रहा है। इसे रखें, या [टेम्प को क्वेरी से बदलें](../टेम्प-को-क्वेरी-से-बदलें/) के साथ इसे एक function में बढ़ाएँ।
- **जब अभिव्यक्ति महँगी है और कई बार उपयोग होती है।** एक database lookup या एक बड़ी गणना को एक loop body में inline करना इसकी लागत को गुणा करता है। variable रखें, या जानबूझकर memoize करें।
- **जब variable एक से अधिक बार assign होता है।** inline करना केवल एकल assignment के लिए सुरक्षित है। अगर variable की कई भूमिकाएँ हैं तो पहले [वेरिएबल विभाजित करें](../वेरिएबल-विभाजित-करें/) का उपयोग करें।
- **जब variable `await` का परिणाम रखता है।** एक awaited मान को inline करना बदलता है कि asynchronous काम कब, और कितनी बार, होता है।

## उलटी रीफ़ैक्टरिंग

[वेरिएबल निकालें](../वेरिएबल-निकालें/) उलटा है। यह एक अभिव्यक्ति लेता है और इसे एक स्थानीय variable के साथ नाम देता है। दोनों अक्सर एक के बाद एक उपयोग होते हैं: एक उलझी अभिव्यक्ति को समझने के लिए variables निकालें, फिर संरचना स्पष्ट होने पर उन्हें inline करें जो शोर निकले।

## संबंधित पैटर्न

- [वेरिएबल निकालें](../वेरिएबल-निकालें/): उलटा; एक अभिव्यक्ति को एक स्थानीय variable के साथ नाम दें।
- [फ़ंक्शन इनलाइन करें](../फ़ंक्शन-इनलाइन-करें/): function स्तर पर वही चाल, एक function के लिए जिसकी body उसके नाम जितनी स्पष्ट है।
- [टेम्प को क्वेरी से बदलें](../टेम्प-को-क्वेरी-से-बदलें/): एक अस्थायी को एक function call में बदलकर हटाता है; इसे पसंद करें जब नाम रखने और साझा करने लायक हो।
- [वेरिएबल विभाजित करें](../वेरिएबल-विभाजित-करें/): कई assignments वाले एक variable को सुलझाता है ताकि हर एक को inline या नाम बदला जा सके।
- [फ़ंक्शन निकालें](../फ़ंक्शन-निकालें/): locals को inline करना अक्सर निकासी को संभव बनाता है।
- [रहस्यमय नाम](../रहस्यमय-नाम/): अस्पष्ट variable नाम inline करने या नाम बदलने का एक मज़बूत संकेत हैं।
- [लंबा फ़ंक्शन](../लंबा-फ़ंक्शन/): लंबे functions locals जमा करते हैं जो विघटन को रोकते हैं।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018। अध्याय 6 Extract Variable के साथ Inline Variable को कवर करता है। <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, “Inline Variable”, Refactoring catalog, refactoring.com। <https://refactoring.com/catalog/inlineVariable.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, पहला संस्करण (Kent Beck, John Brant, William Opdyke, और Don Roberts के साथ), Addison-Wesley, 1999। मूल “Inline Temp” प्रविष्टि।
- Kent Beck, *Tidy First? A Personal Exercise in Empirical Software Design*, O'Reilly Media, 2023। छोटी, उलटने योग्य tidyings और यह विचार कि हर एक किसी भी दिशा में चल सकती है।
- Steve McConnell, *Code Complete*, दूसरा संस्करण, Microsoft Press, 2004। अध्याय 10, “General Issues in Using Variables”, scope, persistence, और हर variable को एक उद्देश्य के लिए उपयोग करने पर।
- William F. Opdyke, *Refactoring Object-Oriented Frameworks*, PhD thesis, University of Illinois at Urbana-Champaign, 1992। उन preconditions का प्रारंभिक औपचारिक उपचार जो refactorings को व्यवहार-संरक्षित बनाती हैं।
- Visual Studio Code दस्तावेज़ीकरण, “Refactoring”। <https://code.visualstudio.com/docs/editing/refactoring>
- Wikipedia, “Referential transparency”, वह गुण जो एक अभिव्यक्ति को inline करने के लिए सुरक्षित बनाता है। <https://en.wikipedia.org/wiki/Referential_transparency>
