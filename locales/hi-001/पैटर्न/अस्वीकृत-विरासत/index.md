---
title: अस्वीकृत विरासत
slug: अस्वीकृत-विरासत
category: code-smells
kind: code-smell
summary: एक subclass ऐसे methods या data विरासत में पाता है जो यह नहीं चाहता, उन्हें अनदेखा करते हुए, उन्हें कुछ न करने के लिए override करते हुए, या throw करते हुए, जो एक ऐसी hierarchy का संकेत देता है जो फ़िट नहीं होती।
aliases:
  - अस्वीकृत विरासत
  - ठुकराई गई वसीयत
  - Refused Bequest
tags:
  - inheritance
  - polymorphism
  - refactoring
  - code-quality
related:
  - लिस्कोव-प्रतिस्थापन-सिद्धांत
  - इनहेरिटेंस-के-बजाय-कंपोज़िशन
  - मेथड-नीचे-ले-जाएँ
  - फ़ील्ड-नीचे-ले-जाएँ
  - सुपरक्लास-को-डेलिगेट-से-बदलें
  - सबक्लास-को-डेलिगेट-से-बदलें
  - इंटरफ़ेस-पृथक्करण-सिद्धांत
  - यो-यो-समस्या
---
# अस्वीकृत विरासत

## सारांश

[Inheritance](https://en.wikipedia.org/wiki/Inheritance_(object-oriented_programming)) एक वसीयत है: एक subclass अपने parent का हर method और field प्राप्त करता है। Refused Bequest वह है जो आप तब सूँघते हैं जब एक subclass प्राप्त का एक भाग नहीं चाहता। यह विरासत में मिले fields को अप्रयुक्त छोड़ता है, विरासत में मिले methods को ख़ाली bodies के साथ override करता है, या उनसे “not supported” throw करता है। Fowler और Beck *Refactoring* में नोट करते हैं कि हल्का रूप, एक subclass जो कुछ विरासत में मिले implementation को अनदेखा करता है, सामान्य और अक्सर हानिरहित है। मज़बूत रूप तब है जब एक subclass parent के *interface* को अस्वीकार करता है: parent type का reference रखने वाले callers अब भरोसा नहीं कर सकते कि एक method काम करेगा। यह [Liskov substitution principle](https://en.wikipedia.org/wiki/Liskov_substitution_principle) को तोड़ता है और ठीक किया जाना चाहिए।

## लक्षण

- overrides जो throw करते हैं: `throw new Error("Not supported")`, `throw new UnsupportedOperationError()`।
- ख़ाली bodies वाले overrides, या जो केवल parent को संतुष्ट करने के लिए एक dummy मान लौटाते हैं (`return 0`, `return []`)।
- विरासत में मिले fields जो subclass में कभी पढ़े या लिखे नहीं जाते, या इसके constructor में placeholders पर set होते हैं।
- callers जो एक method call करने से पहले ठोस type जाँचते हैं: `if (!(method instanceof GiftCard)) method.refund(...)`।
- एक subclass जो एक बड़े parent से केवल एक या दो helper methods का उपयोग करता है, मानो इसने parent का एक प्रकार होने के बजाय कोड पुन: उपयोग के लिए विरासत ली।
- अपवादों के साथ parent पर प्रलेखन: “सभी payment methods को refund किया जा सकता है, gift cards को छोड़कर”।
- parent के अनुबंध के लिए परीक्षण जिन्हें एक subclass के लिए छोड़ना पड़ता है।

## यह नुकसानदेह क्यों है

एक class hierarchy एक वादा करती है: जो कुछ भी आप parent के साथ कर सकते हैं, आप किसी भी child के साथ कर सकते हैं। parent type स्वीकार करने वाला कोड उस वादे पर यह देखे बिना भरोसा करता है कि उसे कौन सा subclass दिया गया। जब एक subclass वसीयत का भाग अस्वीकार करता है, वादा झूठा हो जाता है, और विफलता run time पर उस कोड में दिखती है जिसने कुछ ग़लत नहीं किया, अक्सर subclass से दूर।

सामान्य प्रतिक्रिया रक्षात्मक है: callers `instanceof` जाँचें जोड़ते हैं, और अब आपके पास type पर [दोहराए गए स्विच](../दोहराए-गए-स्विच/) हैं, जिन्हें polymorphism को हटाना था। हर नया subclass ऐसी हर जाँच की समीक्षा के लिए मजबूर करता है।

हल्के रूप की भी लागतें हैं। अप्रयुक्त विरासत में मिले fields पाठकों को भ्रमित करते हैं (“क्या एक digital product का वज़न है?”), objects को फुलाते हैं, और दुरुपयोग को आमंत्रित करते हैं। हर subclass की ज़रूरतों के संघ द्वारा आकार दिए parents तब तक बढ़ते हैं जब तक उन्हें बदलना कठिन न हो, और parent में हर बदलाव उन subclasses को तोड़ने का जोखिम रखता है जो केवल कोड उधार ले रहे थे। पाठक यह पता लगाने के लिए hierarchy में ऊपर-नीचे उछलते हैं कि कौन सा व्यवहार लागू होता है, [यो-यो समस्या](../यो-यो-समस्या/)।

## कारण

- **कोड पुन: उपयोग के लिए inheritance।** एक class कुछ उपयोगी methods पाने के लिए दूसरी का विस्तार करती है, एक सच्चा subtype हुए बिना। Java standard library से क्लासिक उदाहरण `java.util.Stack` का `Vector` का विस्तार करना है, जो एक stack को हर सूची operation देता है, बीच में insertion सहित।
- **एक समय से पहले का सामान्यीकरण।** parent पहले दो subclasses के आसपास डिज़ाइन किया गया था; तीसरा फ़िट नहीं होता, लेकिन विस्तार करना ship करने का सबसे तेज़ तरीका था।
- **व्यवहार पर वास्तविक-दुनिया वर्गीकरण।** “एक gift card एक payment method है” बातचीत में सच है। क्या यह आपकी `PaymentMethod` class के हर operation का समर्थन करता है एक अलग प्रश्न है।
- **मोटी base classes।** कई ज़िम्मेदारियों वाला एक parent गारंटी देता है कि कुछ subclasses उन सभी को नहीं चाहेंगे।

## उदाहरण

एक checkout सिस्टम एक base class के साथ payment methods को model करता है। cards पहले आए, इसलिए base class वह सब कुछ समर्थन करती है जो एक card करता है।

```typescript
export abstract class PaymentMethod {
  constructor(readonly customerId: string) {}

  abstract authorize(amountCents: number): Promise<string>; // returns an authorization ID
  abstract capture(authorizationId: string): Promise<void>;
  abstract refund(authorizationId: string, amountCents: number): Promise<void>;
  abstract saveForFutureUse(): Promise<void>;
}

export class CardPayment extends PaymentMethod {
  constructor(customerId: string, private readonly token: string) { super(customerId); }

  async authorize(amountCents: number) { return gateway.authorize(this.token, amountCents); }
  async capture(id: string) { await gateway.capture(id); }
  async refund(id: string, amountCents: number) { await gateway.refund(id, amountCents); }
  async saveForFutureUse() { await vault.store(this.customerId, this.token); }
}

export class GiftCardPayment extends PaymentMethod {
  constructor(customerId: string, private readonly code: string) { super(customerId); }

  async authorize(amountCents: number) { return giftCards.hold(this.code, amountCents); }
  async capture(id: string) { await giftCards.redeem(id); }
  async refund(): Promise<void> {
    throw new Error("Gift card payments cannot be refunded; issue store credit instead");
  }
  async saveForFutureUse(): Promise<void> {
    // Gift cards are single-use; silently do nothing.
  }
}

// A caller written against the base class.
export async function cancelOrder(payment: PaymentMethod, authorizationId: string, amountCents: number) {
  await payment.refund(authorizationId, amountCents); // throws for gift cards
}

declare const gateway: {
  authorize(token: string, cents: number): Promise<string>;
  capture(id: string): Promise<void>;
  refund(id: string, cents: number): Promise<void>;
};
declare const vault: { store(customerId: string, token: string): Promise<void> };
declare const giftCards: { hold(code: string, cents: number): Promise<string>; redeem(id: string): Promise<void> };
```

`GiftCardPayment` अपनी वसीयत के दो भागों को अस्वीकार करता है: एक ज़ोर से (`refund` throw करता है) और एक चुपचाप (`saveForFutureUse` कुछ नहीं करता, इसलिए एक “इस payment method को याद रखें” checkbox काम करता दिखता है और नहीं करता)। `cancelOrder` compile होता है, समीक्षा पास करता है, और पहले रद्द gift-card order पर production में विफल होता है।

सुधार types को सच बताने देना है। base अनुबंध केवल वह रखता है जो हर payment method समर्थन करता है। वैकल्पिक क्षमताएँ अलग interfaces बन जाती हैं जिन्हें एक class केवल तभी लागू करती है जब उसके पास वास्तव में वे हों, [इंटरफ़ेस पृथक्करण सिद्धांत](../इंटरफ़ेस-पृथक्करण-सिद्धांत/) की भावना में। callers जिन्हें एक क्षमता चाहिए वे इसे अपने parameter types में माँगते हैं, या इसके लिए एक बार जाँचते हैं और एक स्पष्ट वैकल्पिक path लेते हैं।

```typescript
export interface PaymentMethod {
  readonly customerId: string;
  authorize(amountCents: number): Promise<string>;
  capture(authorizationId: string): Promise<void>;
}

export interface Refundable {
  refund(authorizationId: string, amountCents: number): Promise<void>;
}

export interface Storable {
  saveForFutureUse(): Promise<void>;
}

export class CardPayment implements PaymentMethod, Refundable, Storable {
  constructor(readonly customerId: string, private readonly token: string) {}
  async authorize(amountCents: number) { return gateway.authorize(this.token, amountCents); }
  async capture(id: string) { await gateway.capture(id); }
  async refund(id: string, amountCents: number) { await gateway.refund(id, amountCents); }
  async saveForFutureUse() { await vault.store(this.customerId, this.token); }
}

export class GiftCardPayment implements PaymentMethod {
  constructor(readonly customerId: string, private readonly code: string) {}
  async authorize(amountCents: number) { return giftCards.hold(this.code, amountCents); }
  async capture(id: string) { await giftCards.redeem(id); }
}

const isRefundable = (p: PaymentMethod): p is PaymentMethod & Refundable =>
  typeof (p as Partial<Refundable>).refund === "function";

export async function cancelOrder(payment: PaymentMethod, authorizationId: string, amountCents: number) {
  if (isRefundable(payment)) {
    await payment.refund(authorizationId, amountCents);
  } else {
    await storeCredit.issue(payment.customerId, amountCents); // the business rule, made explicit
  }
}

declare const gateway: {
  authorize(token: string, cents: number): Promise<string>;
  capture(id: string): Promise<void>;
  refund(id: string, cents: number): Promise<void>;
};
declare const vault: { store(customerId: string, token: string): Promise<void> };
declare const giftCards: { hold(code: string, cents: number): Promise<string>; redeem(id: string): Promise<void> };
declare const storeCredit: { issue(customerId: string, cents: number): Promise<void> };
```

`cancelOrder` में अभी भी एक type जाँच है, लेकिन यह एक अलग प्रकार की जाँच है। यह एक घोषित क्षमता के बारे में पूछती है, compiler जानता है कि हर branch क्या call कर सकती है, और “gift cards को store credit मिलता है” नियम अब एक error संदेश के बजाय कोड में रहता है। checkout UI इसी तरह “इस payment method को save करें” केवल एक `Storable` के लिए पेश कर सकता है।

दूसरा सामान्य रूप पुन: उपयोग के लिए inheritance है। मान लीजिए एक append-only audit log को मुफ़्त में iteration और `filter` पाने के लिए `class AuditLog extends Array<AuditEntry>` के रूप में लिखा गया। यह `splice`, `pop`, और index assignment भी विरासत में पाता है, जो “append-only” को एक इच्छा बनाते हैं। [सुपरक्लास को डेलिगेट से बदलें](../सुपरक्लास-को-डेलिगेट-से-बदलें/) इसे ठीक करता है: एक private array रखें, `append` और एक read-only iterator उजागर करें, और केवल उन operations को आगे भेजें जो log के पास होने चाहिए।

## मददगार रीफ़ैक्टरिंग

- [मेथड नीचे ले जाएँ](../मेथड-नीचे-ले-जाएँ/) और [फ़ील्ड नीचे ले जाएँ](../फ़ील्ड-नीचे-ले-जाएँ/): हल्के रूप के लिए पारंपरिक सुधार। जो केवल कुछ subclasses उपयोग करते हैं उसे उन subclasses में, या एक नए sibling में ले जाएँ, ताकि parent केवल वह रखे जो सामान्य है।
- [सुपरक्लास को डेलिगेट से बदलें](../सुपरक्लास-को-डेलिगेट-से-बदलें/): जब subclass ने पुन: उपयोग के लिए विरासत ली और parent के interface का समर्थन नहीं करता, तो पूर्व parent को एक field के रूप में रखें और केवल वह आगे भेजें जो आपको चाहिए।
- [सबक्लास को डेलिगेट से बदलें](../सबक्लास-को-डेलिगेट-से-बदलें/): जब भिन्न व्यवहार को एक subclass के बजाय एक pluggable भाग के रूप में बेहतर model किया जाता है।
- [सुपरक्लास निकालें](../सुपरक्लास-निकालें/): एक छोटा सामान्य parent (या interface) प्रस्तुत करें जिसका हर subclass पूरी तरह सम्मान कर सके।
- [पदानुक्रम को समेटें](../पदानुक्रम-को-समेटें/): जब एक subclass इतना अस्वीकार करता है कि यह मुश्किल से अपने parent से भिन्न है, या मुश्किल से उसके साथ है।

## कब उपयोग करें

एक अस्वीकृत वसीयत सहना उचित है जब:

- सबक्लास केवल कुछ विरासत में मिले *कार्यान्वयन* को अनदेखा करता है (एक सहायक जिसे यह कभी कॉल नहीं करता, एक संरक्षित फ़ील्ड जिसकी इसे ज़रूरत नहीं) और पैरेंट के सार्वजनिक इंटरफ़ेस का पूरी तरह सम्मान करता है। फ़ाउलर और बेक कहते हैं कि यह हल्का रूप अक्सर ठीक करने लायक नहीं है।
- पैरेंट एक फ़्रेमवर्क से आता है जिसे आप बदल नहीं सकते, और फ़्रेमवर्क आपसे इसका विस्तार करने की माँग करता है जबकि अधिकांश हुक को नो-ऑप छोड़ते हुए (उदाहरण के लिए यूआई कंपोनेंट पर जीवनचक्र मेथड)।
- अस्वीकृत मेथड पैरेंट के अनुबंध में वैकल्पिक के रूप में प्रलेखित है, और हर कॉलर पहले से डिज़ाइन द्वारा “समर्थित नहीं” परिणाम संभालता है (जावा के कलेक्शन इंटरफ़ेस वैकल्पिक ऑपरेशनों के साथ यह दृष्टिकोण लेते हैं)।
- पदानुक्रम आंतरिक, छोटा, और बदले जाने वाला है।

## कब उपयोग न करें

hierarchy को ठीक करें जब:

- एक override एक ऐसे operation के लिए throw करता है या चुपचाप कुछ नहीं करता जिसके काम करने की parent type के callers अपेक्षा करते हैं।
- callers ने विरासत में मिले methods को call करने से पहले ठोस subclass types जाँचना शुरू कर दिया है।
- एक subclass ने मुख्य रूप से कोड पुन: उपयोग के लिए विरासत ली और parent operations उजागर करता है जो इसके अपने invariants को दूषित करेंगे।
- parent के लिए लिखे अनुबंध परीक्षणों को एक subclass के लिए छोड़ना या विशेष-मामला बनाना पड़ता है।

## संबंधित पैटर्न

- [लिस्कोव प्रतिस्थापन सिद्धांत](../लिस्कोव-प्रतिस्थापन-सिद्धांत/): वह सिद्धांत जिसका इस smell का मज़बूत रूप उल्लंघन करता है।
- [इनहेरिटेंस के बजाय कंपोज़िशन](../इनहेरिटेंस-के-बजाय-कंपोज़िशन/): अधिकांश सुधारों के पीछे का design दिशानिर्देश।
- [इंटरफ़ेस पृथक्करण सिद्धांत](../इंटरफ़ेस-पृथक्करण-सिद्धांत/): छोटे, क्षमता-विशिष्ट interfaces का मतलब है कि किसी को कुछ भी अस्वीकार नहीं करना पड़ता।
- [अलग-अलग इंटरफ़ेस वाली वैकल्पिक क्लास](../अलग-अलग-इंटरफ़ेस-वाली-वैकल्पिक-क्लास/): विपरीत समस्या, जहाँ classes जिन्हें एक interface साझा करना चाहिए नहीं करतीं।
- [यो-यो समस्या](../यो-यो-समस्या/): गहरी hierarchies की पठन कठिनाई, अक्सर आंशिक overrides से बदतर।
- [समानांतर इनहेरिटेंस पदानुक्रम](../समानांतर-इनहेरिटेंस-पदानुक्रम/): एक और संकेत कि inheritance एक ऐसा design ले जा रही है जिसमें यह फ़िट नहीं होती।
- [टेम्पलेट मेथड](../टेम्पलेट-मेथड/): एक वैध pattern जहाँ subclasses design द्वारा वैकल्पिक hook methods को ख़ाली छोड़ सकते हैं।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018, अध्याय 3, “Bad Smells in Code” (Kent Beck के साथ लिखा), और अध्याय 12, “Dealing with Inheritance”। <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, refactorings का online catalog, “Replace Superclass with Delegate”। <https://refactoring.com/catalog/replaceSuperclassWithDelegate.html>
- Barbara Liskov और Jeannette Wing, “A Behavioral Notion of Subtyping”, *ACM Transactions on Programming Languages and Systems*, 16(6), 1994। <https://doi.org/10.1145/197320.197383>
- Erich Gamma, Richard Helm, Ralph Johnson, और John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994। “favor object composition over class inheritance” का स्रोत।
- Joshua Bloch, *Effective Java*, तीसरा संस्करण, Addison-Wesley, 2018, “Favor composition over inheritance”।
- Robert C. Martin, *Agile Software Development, Principles, Patterns, and Practices*, Prentice Hall, 2002। Liskov और interface segregation सिद्धांत।
- Oracle, Java SE API दस्तावेज़ीकरण, “Class Stack”। <https://docs.oracle.com/javase/8/docs/api/java/util/Stack.html>
- Wikipedia, “Liskov substitution principle”। <https://en.wikipedia.org/wiki/Liskov_substitution_principle>
- Wikipedia, “Code smell”। <https://en.wikipedia.org/wiki/Code_smell>
