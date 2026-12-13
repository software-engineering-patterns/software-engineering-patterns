---
title: मेथड ऊपर ले जाएँ
slug: मेथड-ऊपर-ले-जाएँ
category: refactorings
kind: refactoring
summary: एक method को जिसे दो या अधिक subclasses समान रूप से परिभाषित करते हैं उनकी साझा superclass में ले जाएँ, ताकि व्यवहार एक स्थान पर रहे।
aliases:
  - मेथड को ऊपर खींचें
  - Pull Up Method
tags:
  - refactoring
  - inheritance
  - duplication
  - object-oriented
related:
  - मेथड-नीचे-ले-जाएँ
  - फ़ील्ड-ऊपर-ले-जाएँ
  - कंस्ट्रक्टर-बॉडी-ऊपर-ले-जाएँ
  - सुपरक्लास-निकालें
  - डुप्लिकेट-कोड
  - टेम्पलेट-मेथड
  - फ़ंक्शन-को-पैरामीटराइज़-करें
  - सुपरक्लास-को-डेलिगेट-से-बदलें
---
# मेथड ऊपर ले जाएँ

## सारांश

Pull Up Method एक method को जो कई subclasses में दिखता है उनकी सामान्य superclass में ले जाता है और प्रतियों को हटाता है। refactoring के बाद, method एक बार परिभाषित होता है और हर subclass इसे [inherit](https://en.wikipedia.org/wiki/Inheritance_(object-oriented_programming)) करता है। यह Martin Fowler की *Refactoring* के “Dealing with Inheritance” अध्याय में सबसे अधिक उपयोग की जाने वाली refactoring है, और sibling classes में रहने वाले [डुप्लिकेट कोड](../डुप्लिकेट-कोड/) का प्रत्यक्ष इलाज।

## प्रेरणा

sibling classes के बीच दोहराव बनाना आसान और नोटिस करना कठिन है। कोई एक subclass में एक method जोड़ता है, एक सहकर्मी को दूसरे में वही चीज़ चाहिए, और copy-paste सबसे छोटा रास्ता है। महीनों बाद एक प्रति में एक bug ठीक होता है और दूसरी में नहीं, और दोनों subclasses चुपचाप ऐसे कारण से अलग व्यवहार करने लगती हैं जिसका किसी ने इरादा नहीं किया।

Fowler का दृष्टिकोण यह है कि duplicate कोड को समाप्त करना महत्वपूर्ण है क्योंकि एक ही व्यवहार की दो प्रतियाँ एक जोखिम हैं: एक में बदलाव दूसरे में नहीं किया जा सकता है। जब दोहराव एक ही parent की subclasses में है, तो समाधान भाषा में ही है। method को parent में एक बार रखें।

आसान मामला समान bodies वाले दो methods है। अधिक बार, आपको ऐसे methods मिलते हैं जो एक ही काम करते हैं लेकिन थोड़े अलग दिखते हैं: अलग variable नाम, एक ही अवधारणा के लिए एक अलग field नाम, स्वतंत्र कथनों का एक अलग क्रम। उन मामलों में, पहले तैयारी का काम करें। methods को समान बनाएँ, फिर ऊपर खींचें। विशिष्ट तैयारी में शामिल है:

- **[फ़ंक्शन डिक्लेरेशन बदलें](../फ़ंक्शन-डिक्लेरेशन-बदलें/)** ताकि methods का एक ही नाम और parameters हों।
- **[फ़ील्ड ऊपर ले जाएँ](../फ़ील्ड-ऊपर-ले-जाएँ/)** या एक field का नाम बदलना, ताकि दोनों methods एक ही data पढ़ें।
- **[फ़ंक्शन को पैरामीटराइज़ करें](../फ़ंक्शन-को-पैरामीटराइज़-करें/)** जब methods केवल एक literal मान से भिन्न हों, जैसे एक दर या एक label।
- **[एल्गोरिद्म बदलें](../एल्गोरिद्म-बदलें/)** जब दो methods एक ही परिणाम की अलग तरीकों से गणना करते हैं, और एक तरीका स्पष्ट रूप से बेहतर है।
- **[फ़ंक्शन निकालें](../फ़ंक्शन-निकालें/)** जब हर method का केवल एक भाग दोहराया गया है। हर subclass में साझा भाग को एक ही नाम के अंतर्गत निकालें, उसे ऊपर खींचें, और भिन्न भागों को पीछे छोड़ दें।

सबसे दिलचस्प मामला एक method है जिसका समग्र आकार हर subclass में एक ही है लेकिन जो कुछ ऐसा call करता है जो भिन्न है। Fowler का उदाहरण एक लागत गणना है जो एक subclass-विशिष्ट मासिक लागत को बारह से गुणा करती है। आप अभी भी method को ऊपर खींच सकते हैं अगर आप भिन्न टुकड़े को superclass में एक [abstract method](https://en.wikipedia.org/wiki/Method_(computer_programming)#Abstract_methods) के रूप में घोषित करते हैं। उस बिंदु पर आप [टेम्पलेट मेथड](../टेम्पलेट-मेथड/) pattern पर पहुँच गए हैं, जो अक्सर वह जगह है जहाँ बार-बार Pull Up Method ले जाता है।

Pull Up Method इसलिए भी मायने रखता है कि यह पाठक को क्या बताता है। superclass पर परिभाषित एक method एक कथन है कि इस चीज़ का हर प्रकार इस व्यवहार का समर्थन करता है। चार में से तीन subclasses में copy किया गया एक method यह प्रश्न आमंत्रित करता है कि क्या चौथी भुला दी गई थी।

## प्रक्रिया

1. **यह पुष्टि करने के लिए methods का निरीक्षण करें कि वे समान हैं।** अगर नहीं, तो ऊपर की तैयारी चालों का उपयोग करके उन्हें तब तक refactor करें जब तक वे न हों। हर कदम के बाद परीक्षण चलाएँ।
2. **जाँचें कि body में हर method call और field संदर्भ superclass से हल किया जा सकता है।** method द्वारा उपयोग किए गए fields superclass में मौजूद होने चाहिए; अगर नहीं, तो पहले [फ़ील्ड ऊपर ले जाएँ](../फ़ील्ड-ऊपर-ले-जाएँ/) लागू करें। body द्वारा call किए गए methods superclass पर मौजूद होने चाहिए, या तो concrete methods के रूप में या abstract घोषणाओं के रूप में।
3. **अगर signatures भिन्न हैं, तो Change Function Declaration का उपयोग करें** उन्हें उसी signature का बनाने के लिए जो आप superclass पर चाहते हैं।
4. **superclass में एक नया method बनाएँ और subclass methods में से एक की body को इसमें copy करें।** superclass method को `protected` या `public` चिह्नित करें, इसके अनुसार कि callers इसका कैसे उपयोग करते हैं।
5. **compile करें।** TypeScript में, compiler किसी भी ऐसे member की रिपोर्ट करता है जिसका body उपयोग करती है जो superclass के पास नहीं है। अगर एक call किया गया method वास्तव में subclass-विशिष्ट है, तो इसे superclass पर `abstract` घोषित करें (जिसके लिए superclass को स्वयं `abstract` होना आवश्यक है)।
6. **एक subclass method हटाएँ और परीक्षण चलाएँ।** subclass अब superclass संस्करण inherit करती है।
7. **शेष subclass methods को एक-एक करके हटाएँ, हर एक के बाद परीक्षण चलाते हुए।**

`tsconfig.json` में `noImplicitOverride` सक्षम होने के साथ, compiler आगे मदद करता है: अगर एक subclass method जिसे आप हटाना भूल गए अभी भी मौजूद है, तो इसे अब `override` keyword की ज़रूरत है, इसलिए build हर बची प्रति को चिह्नित करता है।

## उदाहरण

एक billing system भुगतान विधियों का मॉडल बनाता है। card भुगतान और bank transfers एक सामान्य `PaymentMethod` की subclasses हैं। दोनों ने एक method विकसित किया जो तय करता है कि क्या एक भुगतान अभी भी refund किया जा सकता है, और दोनों ने एक statement विवरण विकसित किया जो एक ही आकार का पालन करता है।

```typescript
abstract class PaymentMethod {
  constructor(
    readonly paymentId: string,
    readonly amountCents: number,
    readonly capturedAt: Date,
  ) {}
}

class CardPayment extends PaymentMethod {
  constructor(
    paymentId: string,
    amountCents: number,
    capturedAt: Date,
    readonly last4: string,
  ) {
    super(paymentId, amountCents, capturedAt);
  }

  isRefundable(now: Date): boolean {
    const ageMs = now.getTime() - this.capturedAt.getTime();
    return ageMs <= 180 * 24 * 60 * 60 * 1000;
  }

  statementLine(): string {
    return `Card ending ${this.last4}: ${(this.amountCents / 100).toFixed(2)}`;
  }
}

class BankTransferPayment extends PaymentMethod {
  constructor(
    paymentId: string,
    amountCents: number,
    capturedAt: Date,
    readonly ibanSuffix: string,
  ) {
    super(paymentId, amountCents, capturedAt);
  }

  canRefund(asOf: Date): boolean {
    const days = (asOf.getTime() - this.capturedAt.getTime()) / 86_400_000;
    return days <= 180;
  }

  statementLine(): string {
    return `Transfer from account ...${this.ibanSuffix}: ${(this.amountCents / 100).toFixed(2)}`;
  }
}
```

दो प्रकार का दोहराव दृश्य है। `isRefundable` और `canRefund` अलग नामों और थोड़ी अलग गणना के साथ एक ही काम करते हैं। `statementLine` की दोनों classes में एक ही संरचना है, लेकिन label भिन्न है।

**चरण 1: refund methods को समान बनाएँ।** `canRefund` का नाम `isRefundable` (और इसके parameter का `now`) में बदलने के लिए Change Function Declaration का उपयोग करें, callers को update करते हुए। फिर Substitute Algorithm का उपयोग करें ताकि दोनों bodies एक ही अंकगणित का उपयोग करें। जब आप वहाँ हैं तो magic number को एक constant के रूप में बाहर निकालें। परीक्षण चलाएँ।

**चरण 2: refund method को ऊपर खींचें।** हर member जिसका यह उपयोग करता है (`capturedAt`) पहले से superclass पर है, इसलिए body जैसी है वैसी ही जा सकती है।

```typescript
const REFUND_WINDOW_MS = 180 * 24 * 60 * 60 * 1000;

abstract class PaymentMethod {
  constructor(
    readonly paymentId: string,
    readonly amountCents: number,
    readonly capturedAt: Date,
  ) {}

  isRefundable(now: Date): boolean {
    return now.getTime() - this.capturedAt.getTime() <= REFUND_WINDOW_MS;
  }
}
```

`CardPayment` से `isRefundable` हटाएँ, परीक्षण चलाएँ, फिर इसे `BankTransferPayment` से हटाएँ और उन्हें फिर से चलाएँ।

**चरण 3: एक abstract hook के साथ statement पंक्ति को ऊपर खींचें।** दो `statementLine` methods केवल अपने label में भिन्न हैं। हर subclass में label को `statementLabel` नामक एक method में निकालें, ताकि शेष bodies समान हों। फिर `statementLine` को ऊपर खींचें और `statementLabel` को superclass पर `abstract` घोषित करें।

```typescript
abstract class PaymentMethod {
  constructor(
    readonly paymentId: string,
    readonly amountCents: number,
    readonly capturedAt: Date,
  ) {}

  isRefundable(now: Date): boolean {
    return now.getTime() - this.capturedAt.getTime() <= REFUND_WINDOW_MS;
  }

  statementLine(): string {
    return `${this.statementLabel()}: ${(this.amountCents / 100).toFixed(2)}`;
  }

  protected abstract statementLabel(): string;
}

class CardPayment extends PaymentMethod {
  constructor(paymentId: string, amountCents: number, capturedAt: Date, readonly last4: string) {
    super(paymentId, amountCents, capturedAt);
  }

  protected override statementLabel(): string {
    return `Card ending ${this.last4}`;
  }
}

class BankTransferPayment extends PaymentMethod {
  constructor(paymentId: string, amountCents: number, capturedAt: Date, readonly ibanSuffix: string) {
    super(paymentId, amountCents, capturedAt);
  }

  protected override statementLabel(): string {
    return `Transfer from account ...${this.ibanSuffix}`;
  }
}
```

उपयोग नहीं बदलता, जो एक सही refactoring का परीक्षण है:

```typescript
const payments: PaymentMethod[] = [
  new CardPayment("pay_101", 4_250, new Date("2026-06-01"), "4242"),
  new BankTransferPayment("pay_102", 120_000, new Date("2026-01-15"), "3000"),
];

const now = new Date("2026-08-01");
for (const p of payments) {
  console.log(p.statementLine(), p.isRefundable(now) ? "(refundable)" : "");
}
```

refund खिड़की अब एक स्थान पर रहती है, इसलिए policy में एक बदलाव (मान लीजिए, एक बाज़ार में bank transfers के लिए एक छोटी खिड़की) एक आकस्मिक विचलन के बजाय एक subclass में एक जानबूझकर override है। और एक तीसरी भुगतान विधि, जैसे एक digital wallet, refund नियम और statement प्रारूप मुफ़्त में पाती है; compiler इसे एक label प्रदान करने के लिए मजबूर करता है।

## कब उपयोग करें

- **जब दो या अधिक सबक्लासेस में एक ही मेथड है।** यह पाठ्यपुस्तक मामला है: समान बॉडी, समान सिग्नेचर।
- **जब सबक्लास मेथड अलग नामों के अंतर्गत या सतही अंतरों के साथ एक ही काम करते हैं।** उन्हें नाम बदलने और छोटी रीफ़ैक्टरिंग के साथ समान बनाएँ, फिर ऊपर खींचें।
- **जब मेथड एक ढाँचा साझा करते हैं लेकिन एक कदम में भिन्न होते हैं।** भिन्न कदम निकालें, ढाँचे को ऊपर खींचें, और कदम को एब्स्ट्रैक्ट घोषित करें। यह आपको एक [टेम्पलेट मेथड](../टेम्पलेट-मेथड/) देता है।
- **[सुपरक्लास निकालें](../सुपरक्लास-निकालें/) के बाद।** एक बार दो असंबंधित क्लासेस एक नया पैरेंट साझा करती हैं, पुल अप मेथड वह तरीका है जिससे उनका सामान्य व्यवहार उसमें जाता है।
- **जब एक व्यवहार वैचारिक रूप से हर सबटाइप का है।** अगर हर भुगतान विधि रिफ़ंड की जा सकती है, तो पैरेंट को ऐसा कहना चाहिए, भले ही आज केवल दो सबक्लासेस मौजूद हों।

## कब उपयोग न करें

- **जब methods केवल एक जैसे दिखते हैं।** समान कोड वाले दो methods दो अलग business नियमों को encode कर सकते हैं जो आज संयोग से मेल खाते हैं। अगर cards और transfers के लिए refund खिड़कियाँ अलग नियमों द्वारा निर्धारित की जाती हैं, तो उन्हें ऊपर खींचना उन नियमों को जोड़ता है जो स्वतंत्र रूप से बदलेंगे। कोड का दोहराव हमेशा ज्ञान का दोहराव नहीं होता; [खुद को न दोहराएँ](../खुद-को-न-दोहराएँ/) देखें।
- **जब हर subclass के पास method नहीं होना चाहिए।** एक method को ऊपर खींचना इसे हर subclass को देता है, उन सहित जिनके लिए इसका कोई अर्थ नहीं है। एक subclass जो फिर एक inherited method से “not supported” throw करती है [अस्वीकृत विरासत](../अस्वीकृत-विरासत/) दिखा रही है और [लिस्कोव प्रतिस्थापन सिद्धांत](../लिस्कोव-प्रतिस्थापन-सिद्धांत/) को तोड़ सकती है। उन subclasses के लिए जो इसे साझा करती हैं एक मध्यवर्ती superclass, या एक delegate पर विचार करें।
- **जब method उस state पर निर्भर करता है जो केवल subclasses के पास है।** अगर इसे ऊपर खींचने के लिए कई असंबंधित fields को parent में घसीटना आवश्यक होगा, तो parent एक कबाड़ का थैला बन जाता है। पूछें कि क्या व्यवहार इसके बजाय एक अलग सहयोगी में होना चाहिए।
- **जब superclass आपकी नहीं है।** आप एक method को एक framework base class या किसी अन्य टीम द्वारा प्रकाशित class में नहीं खींच सकते। अपनी स्वयं की मध्यवर्ती superclass प्रस्तुत करें, या साझा तर्क को एक function में ले जाएँ जिसे दोनों subclasses call करती हैं।
- **जब inheritance ग़लत उपकरण है।** अगर subclasses केवल कोड साझा करने के लिए मौजूद हैं, तो hierarchy को गहरा करना समस्या को बदतर बनाता है। [सुपरक्लास को डेलिगेट से बदलें](../सुपरक्लास-को-डेलिगेट-से-बदलें/) और [इनहेरिटेंस के बजाय कंपोज़िशन](../इनहेरिटेंस-के-बजाय-कंपोज़िशन/) पहले विचार करने योग्य हैं।

## उलटी रीफ़ैक्टरिंग

[मेथड नीचे ले जाएँ](../मेथड-नीचे-ले-जाएँ/) एक method को एक superclass से उन subclasses में ले जाता है जो वास्तव में इसका उपयोग करती हैं। इसका उपयोग करें जब एक ऊपर खींचा गया method केवल कुछ subclasses के लिए प्रासंगिक निकलता है, या जब subclasses के संस्करण वास्तविक business कारणों से अलग होने लगते हैं।

## संबंधित पैटर्न

- [मेथड नीचे ले जाएँ](../मेथड-नीचे-ले-जाएँ/): उलटा; व्यवहार को नीचे ले जाएँ जब केवल कुछ subclasses को इसकी ज़रूरत हो।
- [फ़ील्ड ऊपर ले जाएँ](../फ़ील्ड-ऊपर-ले-जाएँ/): अक्सर एक पूर्वापेक्षा, ताकि ऊपर खींचा गया method उस data को देख सके जिसका यह उपयोग करता है।
- [कंस्ट्रक्टर बॉडी ऊपर ले जाएँ](../कंस्ट्रक्टर-बॉडी-ऊपर-ले-जाएँ/): duplicate constructor कोड के लिए वही चाल, जिसे विशेष संचालन की ज़रूरत है क्योंकि constructors उसी तरह inherit नहीं होते।
- [सुपरक्लास निकालें](../सुपरक्लास-निकालें/): parent class बनाता है जिसमें methods को ऊपर खींचा जाता है।
- [टेम्पलेट मेथड](../टेम्पलेट-मेथड/): वह design pattern जो उभरता है जब आप एक method ढाँचे को ऊपर खींचते हैं और subclasses में abstract कदम छोड़ते हैं।
- [डुप्लिकेट कोड](../डुप्लिकेट-कोड/): वह smell जिसे यह refactoring हटाती है।
- [फ़ंक्शन को पैरामीटराइज़ करें](../फ़ंक्शन-को-पैरामीटराइज़-करें/): तैयारी के रूप में, लगभग-समान methods को मिलाता है जो एक मान से भिन्न होते हैं।
- [सुपरक्लास को डेलिगेट से बदलें](../सुपरक्लास-को-डेलिगेट-से-बदलें/): विकल्प जब साझा व्यवहार एक inheritance संबंध को उचित नहीं ठहराता।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018। अध्याय 12, “Dealing with Inheritance”, Pull Up Method के साथ खुलता है। <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, “Pull Up Method”, Refactoring catalog, refactoring.com। <https://refactoring.com/catalog/pullUpMethod.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, पहला संस्करण (Kent Beck, John Brant, William Opdyke, और Don Roberts के साथ), Addison-Wesley, 1999। Java उदाहरणों के साथ मूल Pull Up Method प्रविष्टि।
- William F. Opdyke, *Refactoring Object-Oriented Frameworks*, PhD thesis, University of Illinois at Urbana-Champaign, 1992। उन पूर्वशर्तों को परिभाषित करता है जो एक hierarchy में classes के बीच members को ले जाने को व्यवहार-संरक्षक बनाती हैं।
- Erich Gamma, Richard Helm, Ralph Johnson, और John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994। Template Method pattern जो ऊपर खींचे गए ढाँचे उत्पन्न करते हैं।
- Joshua Kerievsky, *Refactoring to Patterns*, Addison-Wesley, 2004। “Form Template Method” Template Method तक पहुँचने के लिए Pull Up Method को extraction के साथ जोड़ता है।
- Andrew Hunt और David Thomas, *The Pragmatic Programmer*, Addison-Wesley, 1999। DRY सिद्धांत और दोहराए गए ज्ञान और दोहराए गए पाठ के बीच का भेद।
- TypeScript Handbook, “Classes”, `abstract` members और `override` keyword को कवर करते हुए। <https://www.typescriptlang.org/docs/handbook/2/classes.html>
- Wikipedia, “Inheritance (object-oriented programming)”। <https://en.wikipedia.org/wiki/Inheritance_(object-oriented_programming)>
