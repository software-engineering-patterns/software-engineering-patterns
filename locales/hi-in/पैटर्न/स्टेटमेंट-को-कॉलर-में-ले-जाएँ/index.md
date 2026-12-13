---
title: स्टेटमेंट को कॉलर में ले जाएँ
slug: स्टेटमेंट-को-कॉलर-में-ले-जाएँ
category: refactorings
kind: refactoring
summary: जब एक function के callers को इसके अंदर के कुछ व्यवहार के अलग संस्करणों की ज़रूरत हो, तो उस व्यवहार को function से बाहर और हर caller में ले जाएँ।
aliases:
  - कथनों को कॉलर्स में ले जाएँ
  - Move Statements to Callers
tags:
  - refactoring
  - functions
  - abstraction
related:
  - स्टेटमेंट-को-फ़ंक्शन-में-ले-जाएँ
  - फ़ंक्शन-निकालें
  - फ़ंक्शन-इनलाइन-करें
  - स्टेटमेंट-खिसकाएँ
  - फ़ंक्शन-डिक्लेरेशन-बदलें
  - फ़्लैग-आर्गुमेंट-हटाएँ
  - डाइवर्जेंट-चेंज
  - क्वेरी-को-मॉडिफ़ायर-से-अलग-करें
---
# स्टेटमेंट को कॉलर में ले जाएँ

## सारांश

Move Statements to Callers एक function से कुछ कथन निकालता है और उनकी एक प्रति हर उस स्थान पर रखता है जो इसे call करता है। आप इसका उपयोग तब करते हैं जब एक function जो व्यवहार एक साथ बंडल करता है वह अब हर caller के लिए एक जैसा नहीं है: कुछ को इसकी ज़रूरत है, कुछ को एक भिन्नता की, और कुछ को इसमें से कुछ भी नहीं। भिन्न भाग को बाहर ले जाना एक function छोड़ता है जो केवल वही करता है जिस पर सभी callers सहमत हैं, और हर caller को बाक़ी अपने तरीके से करने देता है। यह [स्टेटमेंट को फ़ंक्शन में ले जाएँ](../स्टेटमेंट-को-फ़ंक्शन-में-ले-जाएँ/) का उलटा है और Martin Fowler की *Refactoring* के दूसरे संस्करण में जोड़ा गया था।

## प्रेरणा

functions अधिकांश programs में [abstraction](https://en.wikipedia.org/wiki/Abstraction_(computer_science)) की मूल इकाई हैं, और एक abstraction की सीमाएँ हमेशा पहली बार में सही नहीं होतीं। वे बहती भी हैं। एक function दो callers के लिए एक सुसंगत काम करते हुए जीवन शुरू करता है। एक वर्ष बाद पाँच callers हैं, और उनमें से दो लगभग सब कुछ चाहते हैं लेकिन अंतिम कदम नहीं, या वह अंतिम कदम अलग तरह से करवाना चाहते हैं। वह सीमा जो दो callers के लिए अर्थपूर्ण थी अब रास्ते में है।

लुभावना सुधार एक parameter जोड़ना है: `recordPayment(payment, { sendReceipt: false })`। यह एक बार काम करता है, और फिर अगले caller को एक अलग receipt format की ज़रूरत है और options object एक और field उगाता है। flags द्वारा संचालित एक function पढ़ने में कठिन है, परीक्षण करने में कठिन (हर flag संयोजनों को दोगुना करता है), और बदलने में कठिन, क्योंकि हर branch का कहीं कोई caller है। यह बनता हुआ [फ़्लैग आर्गुमेंट हटाएँ](../फ़्लैग-आर्गुमेंट-हटाएँ/) smell है। Fowler का विकल्प भिन्न व्यवहार को callers तक ले जाना है, जहाँ हर एक ठीक वही कर सकता है जिसकी इसे ज़रूरत है बिना साझा function के उनमें से किसी के बारे में जाने।

संकेत कि आपको इस refactoring की ज़रूरत है:

- **एक नए caller को function की ज़रूरत है उसके अंतिम कदम के बिना।** जो कदम यह नहीं चाहता वह ठीक वही है जिसे बाहर जाना चाहिए।
- **callers function के एक भाग की भिन्नताएँ चाहते हैं।** एक email चाहता है, एक मुद्रित receipt, एक कुछ नहीं।
- **function flags या mode parameters इकट्ठा कर रहा है।** हर flag व्यवहार के एक टुकड़े की रक्षा करता है जिसे कुछ callers चाहते हैं और अन्य नहीं।
- **function असंबंधित कारणों से बदलता है।** receipt शब्दों में बदलाव और payment storage में बदलाव दोनों एक ही function में आते हैं। यह [डाइवर्जेंट चेंज](../डाइवर्जेंट-चेंज/) है, और भिन्न चिंता को callers तक अलग करना इसे संबोधित करता है।
- **एक side effect callers को आश्चर्यचकित करता है।** कोई कुछ गणना या संग्रहीत करने के लिए एक function को call करता है और पाता है कि यह एक email भी भेजता है। side effect को callers तक ले जाना इसे वहाँ दृश्य बनाता है जहाँ यह होता है, जो [क्वेरी को मॉडिफ़ायर से अलग करें](../क्वेरी-को-मॉडिफ़ायर-से-अलग-करें/) की प्रतिध्वनि है।

यह refactoring एक मौजूदा सीमा में छोटे समायोजनों के लिए सबसे उपयोगी है। Fowler नोट करते हैं कि जब सीमा बुरी तरह ग़लत है, तो एक बेहतर दृष्टिकोण अक्सर पूरे function को [फ़ंक्शन इनलाइन करें](../फ़ंक्शन-इनलाइन-करें/) के साथ इसके callers में inline करना और फिर [स्टेटमेंट खिसकाएँ](../स्टेटमेंट-खिसकाएँ/) और [फ़ंक्शन निकालें](../फ़ंक्शन-निकालें/) का उपयोग करके बेहतर रेखाओं के साथ नए functions निकालना है।

## प्रक्रिया

1. **एक सरल मामले में, काटें और paste करें।** अगर function के केवल एक या दो callers हैं और यह सरल है, तो function से कथनों को काटें, उन्हें हर call के बाद paste करें, और परीक्षण करें। आप पूरे हो गए।
2. **अन्यथा, कथनों को function के किनारे पर slide करें।** जो कुछ भी आप बाहर ले जाना चाहते हैं उसे function के अंत (या शुरुआत) पर ले जाने के लिए [स्टेटमेंट खिसकाएँ](../स्टेटमेंट-खिसकाएँ/) का उपयोग करें, यह जाँचते हुए कि पुनः क्रमण सुरक्षित है।
3. **उन कथनों को निकालें जिन्हें आप रखना चाहते हैं।** function के उस भाग पर [फ़ंक्शन निकालें](../फ़ंक्शन-निकालें/) लागू करें जो साझा रहता है। नए function को एक अस्थायी, खोजने योग्य नाम दें।
4. **मूल function को हर caller में inline करें।** [फ़ंक्शन इनलाइन करें](../फ़ंक्शन-इनलाइन-करें/) का उपयोग करें। हर caller में अब निकाले गए function की एक call है जिसके बाद ले जाए गए कथनों की इसकी अपनी प्रति है। हर caller के बाद परीक्षण करें।
5. **निकाले गए function का नाम मूल नाम में बदलें,** [फ़ंक्शन डिक्लेरेशन बदलें](../फ़ंक्शन-डिक्लेरेशन-बदलें/) का उपयोग करके, या एक बेहतर नाम में जो इसके संकीर्ण काम से मेल खाता हो। परीक्षण करें।
6. **अब callers को भिन्न होने दें।** हर caller ले जाए गए कथनों की अपनी प्रति को ज़रूरत के अनुसार बदलता है, अलग commits में। अगर दो callers अभी भी एक ही प्रति साझा करते हैं, तो केवल उस भाग के लिए एक छोटा helper निकालने पर विचार करें।

चरण 6 वह है जहाँ से मूल्य आता है, लेकिन यह refactoring का भाग नहीं है। refactoring हर caller में समान प्रतियों और अपरिवर्तित व्यवहार के साथ समाप्त होती है; भिन्नताएँ उसके ऊपर feature काम हैं।

## उदाहरण

एक billing सिस्टम आने वाले payments दर्ज करता है। एक payment दर्ज करना इसे संग्रहीत करता है, इसे invoice पर लागू करता है, और एक receipt email करता है।

```typescript
export interface Payment {
  id: string;
  invoiceId: string;
  amountCents: number;
  method: "card" | "bank-transfer" | "cash";
  receivedAt: Date;
  payerEmail: string;
}

export interface PaymentRepository {
  save(payment: Payment): Promise<void>;
}

export interface InvoiceLedger {
  applyPayment(invoiceId: string, amountCents: number): Promise<{ balanceCents: number }>;
}

export interface Mailer {
  send(to: string, subject: string, body: string): Promise<void>;
}

export function receiptText(payment: Payment, balanceCents: number): string {
  return [
    `We received ${(payment.amountCents / 100).toFixed(2)} for invoice ${payment.invoiceId}.`,
    balanceCents > 0 ? `Remaining balance: ${(balanceCents / 100).toFixed(2)}.` : "Your invoice is paid in full.",
  ].join("\n");
}

export class PaymentRecorder {
  constructor(
    private readonly payments: PaymentRepository,
    private readonly ledger: InvoiceLedger,
    private readonly mailer: Mailer,
  ) {}

  async recordPayment(payment: Payment): Promise<number> {
    await this.payments.save(payment);
    const { balanceCents } = await this.ledger.applyPayment(payment.invoiceId, payment.amountCents);
    await this.mailer.send(payment.payerEmail, `Receipt for invoice ${payment.invoiceId}`, receiptText(payment, balanceCents));
    return balanceCents;
  }
}
```

आज दो callers इसका उपयोग करते हैं: card processor webhook और रात का bank reconciliation job। दोनों email चाहते हैं। अब दो नए callers आते हैं। finance को पुराने सिस्टम से पाँच वर्षों के ऐतिहासिक payments import करने की ज़रूरत है, और 2022 में किए गए एक payment के लिए ग्राहकों को एक receipt email करना चिंताजनक होगा। retail टीम एक point-of-sale terminal जोड़ रही है जो इसके बजाय एक receipt print करता है।

पहली प्रवृत्ति एक flag है:

```typescript
// Tempting, but each new channel adds another branch here.
async recordPayment(payment: Payment, options: { receipt: "email" | "print" | "none" } = { receipt: "email" }) { /* ... */ }
```

इसके बजाय, receipt को callers तक ले जाएँ।

**चरण 1: slide करें।** email पहले से `return` से पहले का अंतिम कथन है, और इसके बाद कुछ भी इस पर निर्भर नहीं करता। किसी sliding की ज़रूरत नहीं।

**चरण 2: जो रहता है उसे निकालें।** साझा भाग payment को संग्रहीत करना और लागू करना है।

```typescript
async zzSaveAndApply(payment: Payment): Promise<number> {
  await this.payments.save(payment);
  const { balanceCents } = await this.ledger.applyPayment(payment.invoiceId, payment.amountCents);
  return balanceCents;
}

async recordPayment(payment: Payment): Promise<number> {
  const balanceCents = await this.zzSaveAndApply(payment);
  await this.mailer.send(payment.payerEmail, `Receipt for invoice ${payment.invoiceId}`, receiptText(payment, balanceCents));
  return balanceCents;
}
```

**चरण 3: `recordPayment` को हर caller में inline करें।** क्योंकि callers class के बाहर रहते हैं, उन्हें mailer की ज़रूरत है, जो उनके पास पहले से उसी dependency container से है। यहाँ inline करने के बाद card webhook है:

```typescript
export async function handleCardPaymentSucceeded(event: CardPaymentEvent, deps: Dependencies): Promise<void> {
  const payment = toPayment(event);
  const balanceCents = await deps.paymentRecorder.zzSaveAndApply(payment);
  await deps.mailer.send(payment.payerEmail, `Receipt for invoice ${payment.invoiceId}`, receiptText(payment, balanceCents));
}
```

bank reconciliation job को वही दो पंक्तियाँ मिलती हैं। हर एक के बाद परीक्षण करें।

**चरण 4: नाम बदलें।** कोई callers न बचने के साथ, पुराना `recordPayment` हटाएँ और `zzSaveAndApply` का नाम `recordPayment` में बदलें। इसका काम अब ठीक वही है जो इसका नाम कहता है। व्यवहार अपरिवर्तित है, और यह commit है।

```typescript
export class PaymentRecorder {
  constructor(
    private readonly payments: PaymentRepository,
    private readonly ledger: InvoiceLedger,
  ) {}

  async recordPayment(payment: Payment): Promise<number> {
    await this.payments.save(payment);
    const { balanceCents } = await this.ledger.applyPayment(payment.invoiceId, payment.amountCents);
    return balanceCents;
  }
}
```

recorder को अब एक mailer की बिल्कुल ज़रूरत नहीं है, जो इसके परीक्षणों को भी सरल बनाता है: कोई नक़ली mailer नहीं, कोई assertions नहीं कि एक email नहीं भेजा गया।

**चरण 5: callers को भिन्न होने दें।** दो email callers समान कोड साझा करते हैं, इसलिए एक छोटा helper उन्हें इसे दोहराने से रोकता है। नए callers अपना काम करते हैं:

```typescript
export async function emailReceipt(mailer: Mailer, payment: Payment, balanceCents: number): Promise<void> {
  await mailer.send(payment.payerEmail, `Receipt for invoice ${payment.invoiceId}`, receiptText(payment, balanceCents));
}

// Card webhook and bank reconciliation
const balance = await deps.paymentRecorder.recordPayment(payment);
await emailReceipt(deps.mailer, payment, balance);

// Historical import: no receipt
for (const legacy of legacyPayments) {
  await deps.paymentRecorder.recordPayment(fromLegacy(legacy));
}

// Point of sale: printed receipt
const posBalance = await deps.paymentRecorder.recordPayment(payment);
await deps.receiptPrinter.print(terminalId, receiptText(payment, posBalance));
```

इसकी तुलना flag संस्करण से करें। एक छठा channel जोड़ना, मान लें एक SMS receipt, अब केवल नए caller को छूता है। recorder छोटा रहता है, और import job पढ़ने वाले किसी को यह सोचने की ज़रूरत नहीं कि क्या यह गुप्त रूप से ग्राहकों को email करता है।

क्रम के बारे में एक सावधानी: मूल function में, email ledger update के बाद और function के return करने से पहले भेजा जाता था। हर caller उस क्रम को संरक्षित करता है। अगर callers ने `recordPayment` को एक database transaction में लपेटा था, तो email को बाहर ले जाना अब इसे commit से पहले के बजाय बाद में भेज सकता है, जो आमतौर पर बेहतर है, लेकिन यह एक बदलाव है जिसे आपको नोटिस और पुष्टि करना चाहिए।

## कब उपयोग करें

- **जब एक नए कॉलर को फ़ंक्शन उसके किसी एक कदम के बिना चाहिए।** उस कदम को बाहर ले जाएँ ताकि फ़ंक्शन केवल वही करे जिस पर हर कॉलर सहमत है।
- **जब कॉलर्स को फ़ंक्शन के भाग की अलग भिन्नताओं की ज़रूरत है।** हर कॉलर को अपनी भिन्नता लागू करने दें।
- **जब एक फ़ंक्शन फ़्लैग या मोड पैरामीटर उगा रहा है।** हर फ़्लैग उस व्यवहार को चिह्नित करता है जिसे कुछ कॉलर्स चाहते हैं और अन्य नहीं; इसके बजाय उस व्यवहार को बाहर ले जाएँ।
- **जब एक छिपा साइड इफ़ेक्ट कॉलर्स को आश्चर्यचकित करता है।** साइड इफ़ेक्ट को कॉल साइट पर स्पष्ट बनाना इसे प्रलेखित करने से स्पष्ट है।
- **जब आप एक फ़ंक्शन को एक अकेली ज़िम्मेदारी तक संकीर्ण कर रहे हैं।** द्वितीयक कदमों को बाहर ले जाना वहाँ पहुँचने का एक तरीका है।

## कब उपयोग न करें

- **जब हर caller अभी भी वही व्यवहार चाहता है।** इसे बाहर ले जाना केवल दोहराव बनाता है। इसे अंदर छोड़ें, या अगर इसे पहले से बाहर कॉपी किया गया है, तो [स्टेटमेंट को फ़ंक्शन में ले जाएँ](../स्टेटमेंट-को-फ़ंक्शन-में-ले-जाएँ/) का उपयोग करें।
- **जब कथन एक invariant लागू करते हैं।** अगर एक payment को संग्रहीत होने पर हमेशा इसके invoice पर लागू होना चाहिए, तो दूसरे कदम को callers तक ले जाना एक caller को इसे भूलने देता है। invariants को function के अंदर रखें।
- **जब कई callers हैं और केवल एक को एक भिन्नता की ज़रूरत है।** बीस callers में कथनों को कॉपी करना ताकि एक भिन्न हो सके एक ख़राब सौदा है। उस एक caller को एक अलग function दें, या एक छोटे, ईमानदार parameter का उपयोग करें।
- **जब function एक public API है।** बाहरी callers ले जाए गए कथनों को अवशोषित नहीं कर सकते। पुराने के साथ एक नया, संकीर्ण function प्रस्तुत करें और पुराने को धीरे-धीरे deprecate करें।
- **जब सीमा एक बड़े तरीके से ग़लत है।** अगर आप function की body का अधिकांश भाग बाहर ले जाएँगे, तो पूरे function को inline करें और बेहतर रेखाओं के साथ फिर से निकालें।

## उलटी रीफ़ैक्टरिंग

[स्टेटमेंट को फ़ंक्शन में ले जाएँ](../स्टेटमेंट-को-फ़ंक्शन-में-ले-जाएँ/) ठीक उलटा है। इसका उपयोग करें जब हर caller में कॉपी किए गए कथन हर जगह एक जैसे निकलें। समय के साथ एक codebase अक्सर व्यवहार को एक function के अंदर और बाहर ले जाता है जैसे-जैसे callers अभिसरित और अपसरित होते हैं; दोनों दिशाएँ स्वस्थ हैं जब तक हर चाल दर्शाती है कि callers आज वास्तव में function का उपयोग कैसे करते हैं।

## संबंधित पैटर्न

- [स्टेटमेंट को फ़ंक्शन में ले जाएँ](../स्टेटमेंट-को-फ़ंक्शन-में-ले-जाएँ/): उलटा, उस कोड को समेकित करने के लिए जिसे हर caller दोहराता है।
- [फ़ंक्शन निकालें](../फ़ंक्शन-निकालें/): प्रक्रिया के दौरान function के उस भाग को निकालता है जो साझा रहता है।
- [फ़ंक्शन इनलाइन करें](../फ़ंक्शन-इनलाइन-करें/): मूल function को इसके callers में inline करता है; पूरी सीमा ग़लत होने पर भी बेहतर उपकरण।
- [स्टेटमेंट खिसकाएँ](../स्टेटमेंट-खिसकाएँ/): कथनों को बाहर जाने से पहले function के किनारे पर ले जाता है।
- [फ़ंक्शन डिक्लेरेशन बदलें](../फ़ंक्शन-डिक्लेरेशन-बदलें/): संकीर्ण function को इसका अंतिम नाम देता है।
- [फ़्लैग आर्गुमेंट हटाएँ](../फ़्लैग-आर्गुमेंट-हटाएँ/): वह समस्या जिसे यह refactoring रोकती है जब callers को अलग व्यवहार की ज़रूरत होने लगती है।
- [डाइवर्जेंट चेंज](../डाइवर्जेंट-चेंज/): असंबंधित कारणों से बदलने वाले एक function में अक्सर एक भाग होता है जो इसके callers के साथ होना चाहिए।
- [क्वेरी को मॉडिफ़ायर से अलग करें](../क्वेरी-को-मॉडिफ़ायर-से-अलग-करें/): एक संबंधित चाल जो एक function से side effects खींचती है ताकि इसका मुख्य काम स्पष्ट हो।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018। Move Statements to Callers features ले जाने पर अध्याय में, इसके उलटे के बगल में दिखता है। <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, “Move Statements to Callers”, Refactoring catalog, refactoring.com। <https://refactoring.com/catalog/moveStatementsToCallers.html>
- Martin Fowler, “Changes for the 2nd Edition of Refactoring”, martinfowler.com। दूसरे संस्करण में नई refactorings सूचीबद्ध करता है। <https://martinfowler.com/articles/refactoring-2nd-changes.html>
- Robert C. Martin, *Clean Code: A Handbook of Agile Software Craftsmanship*, Prentice Hall, 2008। अध्याय 3 flag arguments के विरुद्ध और छिपे side effects के बिना functions के पक्ष में तर्क देता है।
- John Ousterhout, *A Philosophy of Software Design*, Yaknyam Press, 2018। module और function सीमाएँ कहाँ खींचें, और सामान्य-उद्देश्य कोड को विशेष मामले अपने callers पर कब छोड़ने चाहिए इस पर एक चर्चा।
- Kent Beck, *Implementation Patterns*, Addison-Wesley, 2007। local consequences और दोहराव को कम करने जैसे सिद्धांत जो मार्गदर्शन करते हैं कि व्यवहार कहाँ रहना चाहिए।
- Wikipedia, “Side effect (computer science)”। <https://en.wikipedia.org/wiki/Side_effect_(computer_science)>
