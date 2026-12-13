---
title: क्वेरी को मॉडिफ़ायर से अलग करें
slug: क्वेरी-को-मॉडिफ़ायर-से-अलग-करें
category: refactorings
kind: refactoring
summary: एक ऐसे function को विभाजित करें जो एक मान return भी करता है और state भी बदलता है, एक side-effect-मुक्त query और एक अलग modifier में, ताकि callers दुर्घटनावश कार्य किए बिना पूछ सकें।
aliases:
  - क्वेरी को मॉडिफ़ायर से अलग करें
  - Separate Query from Modifier
tags:
  - refactoring
  - api-design
  - side-effects
  - functions
related:
  - कमांड-क्वेरी-पृथक्करण
  - कमांड-क्वेरी-रिस्पॉन्सिबिलिटी-सेग्रीगेशन
  - फ़ंक्शन-निकालें
  - प्योर-फ़ंक्शन
  - फ़ंक्शन-डिक्लेरेशन-बदलें
  - फ़्लैग-आर्गुमेंट-हटाएँ
  - न्यूनतम-आश्चर्य-का-सिद्धांत
---
# क्वेरी को मॉडिफ़ायर से अलग करें

## सारांश

Separate Query from Modifier एक ऐसा function लेता है जो एक साथ दो काम करता है, एक प्रश्न का उत्तर देना और कुछ बदलना, और इसे दो में विभाजित करता है: एक query जो उत्तर return करती है और जिसके कोई अवलोकनीय [side effects](https://en.wikipedia.org/wiki/Side_effect_(computer_science)) नहीं हैं, और एक modifier जो बदलाव करता है। जिन callers को केवल उत्तर चाहिए वे query को call करते हैं और चिंता करना बंद करते हैं। यह वह refactoring है जो कोड को Bertrand Meyer के [कमांड-क्वेरी पृथक्करण](../कमांड-क्वेरी-पृथक्करण/) सिद्धांत के अनुरूप लाती है, और यह Martin Fowler की *Refactoring* के “Refactoring APIs” अध्याय में दिखती है।

## प्रेरणा

एक मान return करने वाला function एक प्रश्न जैसा दिखता है। developers प्रश्नों को स्वतंत्र रूप से call करते हैं: एक dashboard में, एक log कथन में, एक test assertion में, सुविधाजनक होने के कारण लगातार दो बार। जब प्रश्न कुछ करता भी है (एक email भेजता है, एक counter बढ़ाता है, एक queue से एक item का उपभोग करता है), तो वे निर्दोष calls bugs बन जाती हैं।

Fowler का अंगूठे का नियम यह है कि कोई भी function जो एक मान return करता है उसके अवलोकनीय side effects नहीं होने चाहिए। “अवलोकनीय” मायने रखता है। एक गणना किए गए परिणाम को cache करना, debugging के लिए logging, या एक field को lazily initialize करना callers के लिए उस तरह अवलोकनीय नहीं हैं जिसकी उन्हें परवाह है। एक reminder email भेजना, एक पंक्ति लिखना, या अगली call जो return करती है उसे बदलना हैं।

एक बार एक function एक शुद्ध query है, बहुत सी चीज़ें आसान हो जाती हैं:

- आप इसे जितनी बार चाहें, कहीं से भी, किसी भी क्रम में call कर सकते हैं।
- आप calls को इधर-उधर ले जा सकते हैं, परिणामों को cache कर सकते हैं, या एक ऐसी call हटा सकते हैं जिसका परिणाम अप्रयुक्त है, सब व्यवहार बदले बिना।
- आप इसका सादे input और output के साथ परीक्षण कर सकते हैं, email सर्विस के लिए mocks के बिना।
- पाठक नाम पर भरोसा कर सकते हैं। `totalOverdue()` जो emails भेजता है [न्यूनतम आश्चर्य का सिद्धांत](../न्यूनतम-आश्चर्य-का-सिद्धांत/) का उल्लंघन करता है।

modifier पक्ष भी स्पष्ट हो जाता है। एक function जो कुछ return नहीं करता घोषणा करता है “मैं कुछ बदलने के लिए यहाँ हूँ”, और reviewers इसके call sites को उसे ध्यान में रखते हुए देखते हैं।

यह refactoring व्यक्तिगत functions के बारे में है। [कमांड क्वेरी रिस्पॉन्सिबिलिटी सेग्रीगेशन](../कमांड-क्वेरी-रिस्पॉन्सिबिलिटी-सेग्रीगेशन/) (CQRS) एक अलग, बहुत बड़ा विचार है जो वही विभाजन पूरे models और data stores पर लागू करता है, अलग read और write models के साथ। आप एक ऐसे codebase में Separate Query from Modifier सौ बार लागू कर सकते हैं जिसका CQRS से कोई लेना-देना नहीं है।

## प्रक्रिया

ये Fowler के कदम हैं। हर एक के बाद परीक्षण करें।

1. **function कॉपी करें और प्रति का नाम एक query के रूप में रखें।** देखें कि function क्या return करता है। अगर यह एक योग return करता है, तो प्रति को `totalOverdueCents` कहें; अगर यह पहला मेल return करता है, तो इसे `findFirstMiscreant` कहें। एक नाम जो एक संज्ञा या एक प्रश्न के रूप में पढ़ता है एक अच्छा संकेत है।
2. **नए query function से हर side effect हटाएँ।**
3. **static जाँचें चलाएँ** (TypeScript में, compiler और linter)।
4. **मूल function की हर call खोजें।** अगर call return मान का उपयोग करती है, तो इसे query की एक call से बदलें, फिर अगली पंक्ति पर मूल function की एक call डालें। हर call site के बाद परीक्षण करें।
5. **मूल function से return मान हटाएँ।** इसका return type `void` में बदलें और `return` expressions हटाएँ। [फ़ंक्शन डिक्लेरेशन बदलें](../फ़ंक्शन-डिक्लेरेशन-बदलें/) लागू होता है अगर आप इसे एक command के रूप में पढ़ने के लिए इसका नाम भी बदलते हैं।
6. **परीक्षण करें।**
7. **दोहराव को व्यवस्थित करें।** modifier अक्सर query के खोज तर्क को दोहराता है। modifier को query call करने दें, या साझा भाग को [फ़ंक्शन निकालें](../फ़ंक्शन-निकालें/) के साथ निकालें।

चरण 4 वह है जहाँ आप खोजते हैं कि कितने callers केवल उत्तर चाहते थे। अक्सर नए डाले गए modifier calls में से कई अवांछित निकलते हैं, और उन्हें हटाना उन bugs को ठीक करता है जिनका किसी ने निदान नहीं किया था।

## उदाहरण

**पहले।** एक billing module में एक function है जो overdue invoices खोजता है, हर ग्राहक को एक reminder भेजता है, और कुल overdue राशि return करता है।

```typescript
interface Invoice {
  id: string;
  customerEmail: string;
  amountCents: number;
  dueDate: Date;
  paid: boolean;
  lastReminderAt?: Date;
}

interface Mailer {
  send(to: string, subject: string, body: string): Promise<void>;
}

export async function checkOverdueInvoices(
  invoices: Invoice[],
  mailer: Mailer,
  now: Date,
): Promise<number> {
  let total = 0;
  for (const inv of invoices) {
    if (!inv.paid && inv.dueDate < now) {
      total += inv.amountCents;
      await mailer.send(inv.customerEmail, `Invoice ${inv.id} is overdue`, "Please pay at your earliest convenience.");
      inv.lastReminderAt = now;
    }
  }
  return total;
}
```

रात का job reminders भेजने और योग log करने के लिए इसे call करता है। फिर finance dashboard टीम को overdue योग की ज़रूरत पड़ी, उसने यह function पाया, और हर page load पर इसे call किया। ग्राहकों को हर बार एक reminder मिलने लगा जब finance में कोई dashboard refresh करता।

**चरण 1 से 3: एक शुद्ध query।** कॉपी करें, नाम बदलें, side effects हटाएँ। इसे अब mailer की ज़रूरत नहीं है, यह synchronous है, और यह वादे को स्पष्ट बनाने के लिए `readonly` input लेता है।

```typescript
export function overdueInvoices(invoices: readonly Invoice[], now: Date): Invoice[] {
  return invoices.filter((inv) => !inv.paid && inv.dueDate < now);
}

export function totalOverdueCents(invoices: readonly Invoice[], now: Date): number {
  return overdueInvoices(invoices, now).reduce((sum, inv) => sum + inv.amountCents, 0);
}
```

`overdueInvoices` को अलग करना चरण 7 का पूर्वानुमान है: modifier को उसी चयन की ज़रूरत है।

**चरण 4: callers को update करें।** दोनों callers एक repository के ज़रिए invoices load करते हैं और एक logger के ज़रिए log करते हैं, यहाँ घोषित ताकि snippets type-check हों:

```typescript
interface InvoiceRepository {
  openInvoices(): Promise<Invoice[]>;
  recordReminder(invoiceId: string, at: Date): Promise<void>;
}
declare const invoiceRepo: InvoiceRepository;
declare const mailer: Mailer;
declare const logger: { info(message: string): void };
```

dashboard केवल संख्या चाहता है:

```typescript
// Dashboard: before, this sent emails on every refresh.
const overdue = totalOverdueCents(await invoiceRepo.openInvoices(), new Date());
```

रात का job दोनों चाहता है, इसलिए इसे query और फिर मूल मिलता है:

```typescript
const now = new Date();
const invoices = await invoiceRepo.openInvoices();
const total = totalOverdueCents(invoices, now);
await checkOverdueInvoices(invoices, mailer, now);
logger.info(`Overdue total: ${(total / 100).toFixed(2)}`);
```

**चरण 5 से 7: एक शुद्ध modifier।** return मान हटाएँ, इसे एक command के रूप में पढ़ने के लिए इसका नाम बदलें, और चयन के लिए query का पुन: उपयोग करें।

```typescript
export async function sendOverdueReminders(
  invoices: readonly Invoice[],
  mailer: Mailer,
  now: Date,
): Promise<void> {
  for (const inv of overdueInvoices(invoices, now)) {
    await mailer.send(inv.customerEmail, `Invoice ${inv.id} is overdue`, "Please pay at your earliest convenience.");
    await invoiceRepo.recordReminder(inv.id, now);
  }
}
```

**बाद में।** रात का job अब दो स्पष्ट उद्देश्यों के साथ दो कथनों के रूप में पढ़ता है:

```typescript
const now = new Date();
const invoices = await invoiceRepo.openInvoices();
await sendOverdueReminders(invoices, mailer, now);
logger.info(`Overdue total: ${(totalOverdueCents(invoices, now) / 100).toFixed(2)}`);
```

आप एक array literal और एक निश्चित तिथि के साथ `totalOverdueCents` का unit test कर सकते हैं। आप एक नक़ली mailer के साथ `sendOverdueReminders` का परीक्षण कर सकते हैं और ठीक-ठीक जाँच सकते हैं कि कौन से emails गए। और कोई भी एक प्रश्न पूछकर emails नहीं भेज सकता। एक बोनस के रूप में, modifier input object को mutate करने के बजाय repository के ज़रिए reminder को persist करता है, जो एक दूसरा छिपा side effect हटाता है।

## कब उपयोग करें

- **जब एक फ़ंक्शन एक मान रिटर्न करता है और उस स्टेट को भी बदलता है जिसे कॉलर्स देख सकते हैं।** वह संयोजन इस रीफ़ैक्टरिंग का लक्ष्य है।
- **जब कॉलर्स एक फ़ंक्शन को केवल इसके रिटर्न मान के लिए कॉल करते हैं।** अगर कुछ कॉल साइट्स साइड इफ़ेक्ट को अनदेखा करती हैं, या बदतर, इसके बारे में नहीं जानतीं, तो उन्हें अलग करें।
- **जब एक परीक्षण को केवल एक गणना की जाँच के लिए मॉक्स की ज़रूरत है।** गणना को एक क्वेरी में खींचना आपको साइड-इफ़ेक्ट मशीनरी के बिना इसका परीक्षण करने देता है।
- **जब वही फ़ंक्शन “सुरक्षित रहने के लिए” लगातार दो बार कॉल होता है।** दोहराई कॉल केवल क्वेरी के लिए हानिरहित हैं; सुनिश्चित करें कि यह एक है।
- **जब आप एक परिणाम को कैश या मेमोइज़ करना चाहते हैं।** आप केवल वही कैश कर सकते हैं जिसके कोई साइड इफ़ेक्ट नहीं हैं।

## कब उपयोग न करें

- **जब संयोजन atomic होना चाहिए।** `Array.prototype.pop`, एक boolean return करता `Map.prototype.delete`, एक SQL `UPDATE ... RETURNING`, या एक queue का “अगला job लें” जानबूझकर पढ़ने और लिखने को मिलाते हैं। उन्हें विभाजित करना एक check-then-act [race condition](https://en.wikipedia.org/wiki/Race_condition) बनाता है: दो workers दोनों query करते हैं “अगला job 42 है”, फिर दोनों इसका दावा करते हैं। संयुक्त operation रखें, इसका नाम एक command के रूप में रखें (`claimNextJob`), और प्रलेखित करें कि यह वह return करता है जो इसने बदला।
- **जब return मान प्रभाव का वर्णन करता है।** एक modifier जो बनाई गई entity की ID, update की गई पंक्तियों की संख्या, या एक सफलता flag return करता है बदलाव पर रिपोर्ट कर रहा है, एक स्वतंत्र प्रश्न का उत्तर नहीं दे रहा। Fowler इसे स्वीकार करते हैं; Meyer का सिद्धांत का सख़्त रूप नहीं करता, लेकिन अधिकांश codebases इसे व्यावहारिक पाते हैं।
- **जब side effect अवलोकनीय नहीं है।** lazy initialization, memoization, metrics counters, और debug logging यह नहीं बदलते कि callers क्या देखते हैं। उन्हें query के अंदर छोड़ें।
- **जब विभाजन एक महँगे operation को दोगुना करता है।** अगर query और modifier दोनों एक मिलियन records scan करते हैं, तो रात का job अब दो बार scan करता है। query के परिणाम को modifier में पास करें, जैसा उदाहरण `invoices` के साथ करता है, या उस एक hot path में उन्हें संयुक्त रखें।
- **जब fluent interface ही बिंदु है।** builders और chained APIs modifiers से `this` return करते हैं। वह return chaining के लिए है, एक query नहीं, और ठीक है।

## संबंधित पैटर्न

- [कमांड-क्वेरी पृथक्करण](../कमांड-क्वेरी-पृथक्करण/): सिद्धांत; यह refactoring वह है जिससे आप इसे मौजूदा कोड पर लागू करते हैं।
- [कमांड क्वेरी रिस्पॉन्सिबिलिटी सेग्रीगेशन](../कमांड-क्वेरी-रिस्पॉन्सिबिलिटी-सेग्रीगेशन/): एक architectural pattern जो पूरे read और write models को विभाजित करता है, एक अकेले function से कहीं आगे।
- [प्योर फ़ंक्शन](../प्योर-फ़ंक्शन/): आप जो query निकालते हैं वह अक्सर शुद्ध होती है, या इसके क़रीब।
- [फ़ंक्शन निकालें](../फ़ंक्शन-निकालें/): नई query और modifier के बीच चयन तर्क साझा करने के लिए उपयोग किया जाता है।
- [फ़ंक्शन डिक्लेरेशन बदलें](../फ़ंक्शन-डिक्लेरेशन-बदलें/): modifier का नाम बदलें ताकि इसका नाम एक command के रूप में पढ़े।
- [फ़्लैग आर्गुमेंट हटाएँ](../फ़्लैग-आर्गुमेंट-हटाएँ/): एक और API refactoring जो एक function को स्पष्ट उद्देश्यों वाले दो में विभाजित करती है।
- [न्यूनतम आश्चर्य का सिद्धांत](../न्यूनतम-आश्चर्य-का-सिद्धांत/): छिपे प्रभावों वाली एक query आश्चर्यजनक की परिभाषा है।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018। अध्याय 11, “Refactoring APIs”, Separate Query from Modifier के साथ शुरू होता है। <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, “Separate Query from Modifier”, Refactoring catalog, refactoring.com। <https://refactoring.com/catalog/separateQueryFromModifier.html>
- Martin Fowler, “CommandQuerySeparation”, martinfowler.com, 2005। सिद्धांत और उन अपवादों की एक छोटी चर्चा जिन्हें Fowler स्वीकार करते हैं, जैसे stack pop। <https://martinfowler.com/bliki/CommandQuerySeparation.html>
- Bertrand Meyer, *Object-Oriented Software Construction*, दूसरा संस्करण, Prentice Hall, 1997। Command-Query Separation सिद्धांत की उत्पत्ति।
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, पहला संस्करण, Addison-Wesley, 1999। उसी नाम के अंतर्गत मूल प्रविष्टि।
- Robert C. Martin, *Clean Code: A Handbook of Agile Software Craftsmanship*, Prentice Hall, 2008। अध्याय 3, “Functions”, side effects और command query separation पर चर्चा करता है।
- Greg Young, “CQRS Documents”, 2010, और Martin Fowler, “CQRS”, martinfowler.com, 2011, उस architectural pattern के लिए जो नाम साझा करता है। <https://martinfowler.com/bliki/CQRS.html>
- Wikipedia, “Command-query separation”। <https://en.wikipedia.org/wiki/Command%E2%80%93query_separation>
