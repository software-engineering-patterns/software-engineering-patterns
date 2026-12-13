---
title: टाइपस्टेट
slug: टाइपस्टेट
category: functional
kind: pattern
summary: एक object की protocol स्थिति को उसके स्थैतिक type में ट्रैक करें, ताकि ग़लत स्थिति में एक ऑपरेशन कॉल करना एक run-time विफलता के बजाय एक compile त्रुटि हो।
aliases:
  - टाइपस्टेट
  - टाइपस्टेट पैटर्न
  - टाइपस्टेट-उन्मुख प्रोग्रामिंग
  - Typestate
  - Typestate Pattern
  - Typestate-Oriented Programming
tags:
  - type-driven-design
  - protocols
  - state-machines
  - correctness
related:
  - अमान्य-स्टेट-को-अभिव्यक्त-न-होने-दें
  - स्टेट
  - फ़ाइनाइट-स्टेट-मशीन
  - बिल्डर
  - पार्स-करें-वैलिडेट-नहीं
  - रिसोर्स-एक्विज़िशन-इज़-इनिशियलाइज़ेशन
  - ब्रांडेड-टाइप
---
# टाइपस्टेट

## सारांश

कई objects एक protocol का पालन करते हैं: एक file को पढ़ने से पहले खोलना होगा और बंद होने के बाद पढ़ा नहीं जाना चाहिए; एक भुगतान को कैप्चर होने से पहले अधिकृत होना होगा। typestate वर्तमान protocol स्थिति को object के type का हिस्सा बनाता है और हर ऑपरेशन को एक signature देता है जो केवल सही स्थिति स्वीकार करता है और अगली लौटाता है। कभी अधिकृत न हुए भुगतान पर `capture()` कॉल करना तब production में फेंकने के बजाय compile होने में विफल होता है।

## अन्य नाम

टाइपस्टेट पैटर्न (typestate pattern), टाइपस्टेट-उन्मुख प्रोग्रामिंग (typestate-oriented programming; एल्ड्रिच और सहयोगियों का भाषा-डिज़ाइन दृष्टिकोण, जहाँ स्थितियाँ प्रथम-श्रेणी हैं)। अंतर्निहित विश्लेषण को [typestate analysis](https://en.wikipedia.org/wiki/Typestate_analysis) कहा जाता है।

## उद्देश्य

अनुमत ऑपरेशनों की एक [फ़ाइनाइट-स्टेट मशीन](../फ़ाइनाइट-स्टेट-मशीन/) को type system में encode करें ताकि compiler, न कि run-time जाँचें, protocol का उल्लंघन करने वाले ऑपरेशन अनुक्रमों को अस्वीकार करे।

## समस्या

एक checkout सर्विस एक card processor के साथ एकीकृत होती है जिसके protocol के चार चरण हैं: एक भुगतान बनाएँ, उसे अधिकृत करें (card पर धन आरक्षित करें), फिर या तो उसे कैप्चर करें (पैसा लें) या उसे रद्द करें (रोक छोड़ें)। कैप्चर किए भुगतान वापस किए जा सकते हैं; रद्द किए नहीं। पहला कार्यान्वयन एक अकेली class है:

- `capture()`, `void()`, और `refund()` हर एक `if (this.status !== "authorized") throw ...` से शुरू होता है।
- ऑर्डर-रद्दीकरण प्रवाह में एक देर रात का सुधार एक ऐसे भुगतान पर `refund()` कॉल करता है जो केवल अधिकृत था। जाँच फेंकती है, रद्दीकरण job crash होता है, और रोक सात दिनों तक ग्राहक के card पर बनी रहती है।
- code review आसानी से bug नहीं पकड़ सकता, क्योंकि कॉल स्थल पर `payment.refund()` ठीक `payment.void()` जितना वैध दिखता है। केवल run-time status, पाठक के लिए अज्ञात, तय करता है कि कौन सा वैध है।

protocol ज्ञात, सीमित, और छोटा है। फिर भी कोड के types में कुछ भी इसे प्रतिबिंबित नहीं करता, इसलिए compiler मदद नहीं कर सकता।

## संदर्भ और प्रभावी कारक

- **protocols हर जगह हैं।** connections, files, transactions, builders, भुगतान, और hardware peripherals सभी में वैध ऑपरेशनों के क्रम हैं।
- **run-time जाँचें त्रुटियाँ देर से पकड़ती हैं।** production में एक फेंकी गई “अमान्य स्थिति” त्रुटि अक्सर एक अनुक्रमण bug का पहला संकेत है।
- **compiler कॉल स्थल देखता है।** अगर स्थितियाँ types हैं, तो हर दुरुपयोग build के दौरान दिखता है।
- **aliasing स्थैतिक स्थिति को कमज़ोर करता है।** अगर दो संदर्भ एक ही object की ओर इंगित करते हैं और एक उसकी स्थिति आगे बढ़ाता है, तो दूसरे का स्थैतिक type अब एक झूठ है। स्वामित्व (Rust) या linear types वाली भाषाएँ इसे संभालती हैं; TypeScript नहीं।
- **स्थिति अक्सर run-time डेटा पर निर्भर करती है।** प्राधिकरण सफल हुआ या नहीं यह केवल एक नेटवर्क कॉल के बाद ज्ञात है, इसलिए कोड को शाखा करनी होगी और स्थैतिक स्थिति को शाखा का अनुसरण करना होगा।
- **उपयोग में आसानी।** स्थितियों को types में encode करना generic पैरामीटर और समझने के लिए अधिक types जोड़ता है।

## समाधान

हर protocol स्थिति को एक अलग type के रूप में दर्शाएँ, या तो अलग classes या एक स्थिति type पैरामीटर वाली एक अकेली generic class। फिर:

1. हर ऑपरेशन को एक signature दें जो केवल उन स्थितियों पर मौजूद है (या केवल उन्हें स्वीकार करता है) जहाँ यह वैध है।
2. स्थिति-बदलने वाले ऑपरेशनों से receiver को संशोधित करने के बजाय अगली स्थिति के साथ typed *एक नया मान लौटवाएँ*।
3. जहाँ अगली स्थिति एक run-time परिणाम पर निर्भर करती है, संभावित अगली स्थितियों का एक union लौटाएँ और कॉलर को उसे सीमित करने दें।
4. constructors को निजी बनाएँ ताकि एक दी गई स्थिति में मान पाने का एकमात्र तरीक़ा वैध संक्रमणों के ज़रिए हो।

प्रतिभागी हैं:

- **स्थिति चिह्नक**: types जो स्थितियों के नाम देते हैं (`"created"`, `"authorized"`, `"captured"`, `"voided"`)।
- **Stateful handle**: अपनी स्थिति द्वारा पैरामीटरीकृत object, जैसे `Payment<S>`।
- **संक्रमण**: `Payment<A> -> Payment<B>` typed methods या फ़ंक्शन।
- **Client कोड**: जो केवल वैध अनुक्रम व्यक्त कर सकता है।

typestate [स्टेट](../स्टेट/) पैटर्न से भिन्न है, जो protocol स्थितियों को भी मॉडल करता है लेकिन run time पर उन पर dispatch करता है: object आंतरिक रूप से व्यवहार बदलता है, और अवैध कॉल स्थिति object द्वारा संभाले जाते हैं (अक्सर फेंककर)। typestate उस ज्ञान को type checker में ले जाता है। यह [अमान्य स्टेट को अभिव्यक्त न होने दें](../अमान्य-स्टेट-को-अभिव्यक्त-न-होने-दें/) से भी भिन्न है, जो बाधित करता है कि कौन सा *डेटा* मौजूद हो सकता है; typestate बाधित करता है कि कौन से *ऑपरेशन* किस क्रम में कॉल किए जा सकते हैं।

## संरचना

```mermaid
stateDiagram-v2
    [*] --> Created: Payment.create()
    Created --> Authorized: authorize() succeeds
    Created --> Declined: authorize() declined
    Authorized --> Captured: capture()
    Authorized --> Voided: void()
    Captured --> Refunded: refund()
    Declined --> [*]
    Voided --> [*]
    Refunded --> [*]
```

हर box एक type है। हर तीर एक method है जो केवल स्रोत type पर मौजूद है और लक्ष्य type लौटाता है। `authorize()` के दो संभावित लक्ष्य हैं, इसलिए यह एक union लौटाता है, और कॉलर को कुछ और कॉल करने से पहले जाँचना होगा कि उसे कौन सा मिला। `Authorized` से `Refunded` तक कोई तीर नहीं है, इसलिए एक अधिकृत भुगतान पर कोई `refund()` नहीं है, और समस्या कथन का देर रात का bug लिखा नहीं जा सकता।

## उदाहरण

यह TypeScript version एक phantom-जैसे स्थिति पैरामीटर के साथ एक generic class उपयोग करता है जो एक field में भी संग्रहीत है, इसलिए स्थितियाँ संरचनात्मक रूप से अलग हैं। methods यह सीमित करने के लिए एक `this` पैरामीटर घोषित करते हैं कि कौन सी स्थितियाँ उन्हें कॉल कर सकती हैं।

```typescript
type PaymentState = "created" | "authorized" | "declined" | "captured" | "voided" | "refunded";

interface CardProcessor {
  authorize(paymentId: string, amountCents: number, cardToken: string): Promise<{ approved: boolean; authCode?: string; reason?: string }>;
  capture(paymentId: string, authCode: string, amountCents: number): Promise<void>;
  release(paymentId: string, authCode: string): Promise<void>;
  refund(paymentId: string, amountCents: number): Promise<void>;
}

interface PaymentData {
  readonly id: string;
  readonly orderId: string;
  readonly amountCents: number;
  readonly authCode?: string;
  readonly declineReason?: string;
}

export class Payment<S extends PaymentState> {
  private constructor(
    readonly state: S,
    readonly data: PaymentData,
    private readonly processor: CardProcessor,
  ) {}

  static create(processor: CardProcessor, orderId: string, amountCents: number): Payment<"created"> {
    return new Payment("created", { id: crypto.randomUUID(), orderId, amountCents }, processor);
  }

  async authorize(
    this: Payment<"created">,
    cardToken: string,
  ): Promise<Payment<"authorized"> | Payment<"declined">> {
    const result = await this.processor.authorize(this.data.id, this.data.amountCents, cardToken);
    return result.approved && result.authCode
      ? new Payment("authorized", { ...this.data, authCode: result.authCode }, this.processor)
      : new Payment("declined", { ...this.data, declineReason: result.reason ?? "unknown" }, this.processor);
  }

  async capture(this: Payment<"authorized">): Promise<Payment<"captured">> {
    await this.processor.capture(this.data.id, this.authCode(), this.data.amountCents);
    return new Payment("captured", this.data, this.processor);
  }

  async void(this: Payment<"authorized">): Promise<Payment<"voided">> {
    await this.processor.release(this.data.id, this.authCode());
    return new Payment("voided", this.data, this.processor);
  }

  async refund(this: Payment<"captured">): Promise<Payment<"refunded">> {
    await this.processor.refund(this.data.id, this.data.amountCents);
    return new Payment("refunded", this.data, this.processor);
  }

  isAuthorized(): this is Payment<"authorized"> {
    return this.state === "authorized";
  }

  private authCode(): string {
    if (!this.data.authCode) throw new Error(`payment ${this.data.id} has no auth code`);
    return this.data.authCode;
  }
}
```

client कोड protocol आरेख की तरह पढ़ता है, और compiler हर उस तीर को अस्वीकार करता है जो उस पर नहीं है।

```typescript
declare const processor: CardProcessor;
declare function shipOrder(orderId: string): Promise<boolean>;

async function checkout(orderId: string, amountCents: number, cardToken: string): Promise<string> {
  const created = Payment.create(processor, orderId, amountCents);
  const authorized = await created.authorize(cardToken);

  if (!authorized.isAuthorized()) {
    return `declined: ${authorized.data.declineReason}`;
  }

  // authorized is now Payment<"authorized">
  const shipped = await shipOrder(orderId);
  if (!shipped) {
    await authorized.void();
    return "voided: could not ship";
  }

  const captured = await authorized.capture();
  return `captured ${captured.data.id}`;
}

async function cancelAfterAuthorization(payment: Payment<"authorized">): Promise<void> {
  // await payment.refund();
  //   Error: The 'this' context of type 'Payment<"authorized">' is not assignable
  //   to method's 'this' of type 'Payment<"captured">'.
  await payment.void(); // the only legal way to release an authorized payment
}
```

comment की गई पंक्ति समस्या कथन का bug है। यह अब compile नहीं होती, और त्रुटि संदेश ठीक उस protocol नियम की ओर इंगित करता है जो तोड़ा गया।

एक कमी बाक़ी है, और उसके बारे में ईमानदार होना सार्थक है: TypeScript आपको पुराना `authorized` संदर्भ रखने और उस पर दो बार `capture()` कॉल करने से नहीं रोकता। Rust इसे रोकता है क्योंकि `capture(self)` मान का उपभोग करता है। TypeScript में, जहाँ मायने रखता है वहाँ दोहरे उपयोग के लिए एक run-time guard जोड़ें (एक “उपभुक्त” flag, या processor पर एक idempotency key)।

## कब उपयोग करें

- एक API का एक स्पष्ट, छोटा protocol है और दुरुपयोग महँगा है: भुगतान, डेटाबेस transactions, नेटवर्क connections, file handles, hardware drivers, cryptographic contexts।
- आप एक library प्रकाशित करते हैं और चाहते हैं कि उपयोगकर्ता दस्तावेज़ीकरण के बजाय autocompletion और compile त्रुटियों के ज़रिए वैध अनुक्रम खोजें।
- आवश्यक चरणों वाले builders: एक request builder जो आपको URL और method सेट होने तक `send()` कॉल नहीं करने देगा (एक typed [बिल्डर](../बिल्डर/))।
- आपकी भाषा अद्वितीय स्वामित्व या linear उपयोग लागू करती है (Rust, या [substructural type systems](https://en.wikipedia.org/wiki/Substructural_type_system) वाली भाषाएँ), इसलिए स्थैतिक स्थिति को alias करके दूर नहीं किया जा सकता।
- workflows जहाँ हर चरण अगले के लिए ज़रूरी नया डेटा उत्पन्न करता है, इसलिए एक नया typed मान लौटाना वैसे भी स्वाभाविक है।

## कब उपयोग न करें

- स्थिति संग्रहीत और फिर से load की जाती है, जैसे एक डेटाबेस में एक ऑर्डर record जिसका status दिनों में बदलता है। भंडारण सीमा पर type खो जाता है; load करते समय एक discriminated union और [पार्स करें, वैलिडेट नहीं](../पार्स-करें-वैलिडेट-नहीं/) उपयोग करें।
- object साझा है और कई जगहों से संशोधित होता है, जैसे एक connection pool प्रविष्टि। प्रति संदर्भ स्थैतिक स्थिति एक साझा गतिशील स्थिति से मेल नहीं खाती; [स्टेट](../स्टेट/) पैटर्न या एक run-time [फ़ाइनाइट-स्टेट मशीन](../फ़ाइनाइट-स्टेट-मशीन/) उपयोग करें।
- protocol बड़ा है या अक्सर बदलता है। types के रूप में दर्जनों स्थितियाँ और संक्रमण बनाए रखने में कठिन हो जाते हैं।
- अधिकांश संक्रमण run-time परिणामों पर निर्भर करते हैं, इसलिए लगभग हर कॉल एक union लौटाता है जिसे सीमित करना होगा। स्थैतिक गारंटियाँ सिकुड़ती हैं जबकि औपचारिकता बढ़ती है।
- आपकी टीम या भाषा encoding को अस्पष्ट बनाती है। एक अच्छी तरह से टेस्ट की गई run-time जाँच उन types से बेहतर काम कर सकती है जिन्हें कोई नहीं पढ़ सकता।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| अवैध ऑपरेशन अनुक्रम compile त्रुटियाँ हैं | पढ़ने और बनाए रखने के लिए अधिक types और generic पैरामीटर |
| autocompletion वर्तमान स्थिति के लिए केवल वैध ऑपरेशन दिखाता है | स्वामित्व या linear types के बिना, पुराने संदर्भों का अभी भी दुरुपयोग हो सकता है |
| हर method में कोई रक्षात्मक “अमान्य स्थिति” जाँचें नहीं | मान serialize या संग्रहीत होने पर स्थिति खो जाती है |
| protocol signatures में दस्तावेज़ित है | run-time शाखाकरण ऐसे unions उत्पन्न करता है जिन्हें हर चरण पर सीमित करना होगा |
| protocol को refactor करना हर प्रभावित कॉल स्थल को सामने लाता है | संशोधित करने वाले APIs को नए मान लौटाने के लिए फिर से डिज़ाइन करना होगा |

केंद्रीय तनाव स्थैतिक निश्चितता और गतिशील वास्तविकता के बीच है। typestate सबसे मज़बूत है जब object का पूरा जीवनकाल एक फ़ंक्शन या एक request के अंदर रहता है, ताकि compiler हर चरण देखे। यह तब कमज़ोर होता है जब स्थिति एक ऐसी सीमा पार करती है जिसका type checker अनुसरण नहीं कर सकता: भंडारण, नेटवर्क, साझा संदर्भ, या समवर्ती कार्य। इसे अल्पकालिक protocol handles के लिए उपयोग करें, और दीर्घकालिक या साझा entities के लिए run-time state machines पर लौटें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **स्थितियों को संरचनात्मक रूप से अलग बनाएँ।** TypeScript types की संरचनात्मक तुलना करता है, इसलिए एक अप्रयुक्त type पैरामीटर `Payment<"created">` को `Payment<"captured">` से अलग नहीं करता। स्थिति को एक field में संग्रहीत करें (जैसा उदाहरण करता है) या एक [ब्रांडेड टाइप](../ब्रांडेड-टाइप/) चिह्नक उपयोग करें।
- **`this` पैरामीटर या अलग classes उपयोग करें।** एक `this: Payment<"authorized">` पैरामीटर एक method को एक स्थिति तक सीमित करता है। प्रति स्थिति अलग classes अधिक शब्दाडंबरपूर्ण हैं लेकिन स्पष्ट त्रुटि संदेश और बेहतर autocompletion देती हैं।
- **लौटाएँ, संशोधित न करें।** receiver को संशोधित करना और उसका स्थैतिक type बदलना TypeScript में असंभव है। अगली स्थिति को एक नए मान के रूप में लौटाएँ।
- **शाखाकरण के लिए type guards दें।** `isAuthorized()` जैसे methods कॉलरों को स्थितियों के एक union को साफ़ सीमित करने देते हैं।
- **संसाधन प्रबंधन के साथ संयोजित करें।** उन handles के लिए जिन्हें बंद करना होगा, typestate को [रिसोर्स एक्विज़िशन इज़ इनिशियलाइज़ेशन](../रिसोर्स-एक्विज़िशन-इज़-इनिशियलाइज़ेशन/) या `using` घोषणाओं के साथ जोड़ें ताकि त्रुटियों पर भी अंतिम स्थिति तक पहुँचा जाए।
- **Rust में, `self` का उपभोग करें।** संक्रमण methods में `self` को मान द्वारा लेना पुरानी स्थिति को अनुपयोगी बनाता है, जो aliasing कमी को पूरी तरह बंद करता है।

## ज्ञात उपयोग

- स्ट्रॉम और येमिनी के मूल typestate काम ने 1980 के दशक में IBM Research में NIL भाषा में typestate जाँच जोड़ी।
- रस्ट microcontrollers के लिए hardware abstraction layers pins और peripherals के लिए typestate उपयोग करती हैं: एक इनपुट के रूप में कॉन्फ़िगर किया pin `set_high()` जैसे आउटपुट methods उजागर नहीं करता। Embedded Rust Book तकनीक को दस्तावेज़ित करती है।
- रस्ट book का object-oriented डिज़ाइन पैटर्न पर अध्याय एक blog post workflow को अलग types (`DraftPost`, `PendingReviewPost`, `Post`) के रूप में encode करके दिखाता है।
- कार्नेगी मेलन विश्वविद्यालय की Plaid भाषा typestate-उन्मुख प्रोग्रामिंग के इर्द-गिर्द डिज़ाइन की गई थी।
- माइक्रोसॉफ़्ट के Fugue और Vault शोध projects, डेलाइन और फ़ेंड्रिच द्वारा, ने C# और C-जैसे कोड में संसाधनों के लिए typestate protocols जाँचे।

## संबंधित पैटर्न

- [अमान्य स्टेट को अभिव्यक्त न होने दें](../अमान्य-स्टेट-को-अभिव्यक्त-न-होने-दें/): डेटा को बाधित करता है; typestate ऑपरेशनों और उनके क्रम को बाधित करता है।
- [स्टेट](../स्टेट/): run-time object-oriented version, जहाँ object अपनी स्थिति बदलने पर अपना व्यवहार बदलता है।
- [फ़ाइनाइट-स्टेट मशीन](../फ़ाइनाइट-स्टेट-मशीन/): वह मॉडल जिसे typestate types में encode करता है।
- [बिल्डर](../बिल्डर/): एक typestate builder `build()` उपलब्ध होने से पहले अनिवार्य चरणों की आवश्यकता करता है।
- [पार्स करें, वैलिडेट नहीं](../पार्स-करें-वैलिडेट-नहीं/): भंडारण में type खो चुके डेटा को load करते समय एक सटीक स्थिति type पुनः प्राप्त करता है।
- [रिसोर्स एक्विज़िशन इज़ इनिशियलाइज़ेशन](../रिसोर्स-एक्विज़िशन-इज़-इनिशियलाइज़ेशन/): गारंटी देता है कि एक संसाधन protocol की अंतिम स्थिति तक पहुँचा जाए।
- [ब्रांडेड टाइप](../ब्रांडेड-टाइप/): TypeScript में स्थिति चिह्नकों को संरचनात्मक रूप से अलग बनाने का एक तरीक़ा।

## संदर्भ और आगे पढ़ने के लिए

- Robert E. Strom और Shaula Yemini, “Typestate: A programming language concept for enhancing software reliability”, *IEEE Transactions on Software Engineering* SE-12(1), 1986। <https://doi.org/10.1109/TSE.1986.6312929>
- Robert DeLine और Manuel Fähndrich, “Typestates for Objects”, *ECOOP 2004*, Lecture Notes in Computer Science 3086, Springer, 2004।
- Jonathan Aldrich, Joshua Sunshine, Darpan Saini, और Zachary Sparks, “Typestate-oriented programming”, *OOPSLA Companion (Onward!)*, ACM, 2009।
- Cliff L. Biffle, “The Typestate Pattern in Rust”, cliffle.com। <https://cliffle.com/blog/rust-typestate/>
- Steve Klabnik और Carol Nichols, *The Rust Programming Language*, “Implementing an Object-Oriented Design Pattern”। <https://doc.rust-lang.org/book/ch18-03-oo-design-patterns.html>
- The Rust Embedded Working Group, *The Embedded Rust Book*, “Typestate Programming”। <https://docs.rust-embedded.org/book/static-guarantees/typestate-programming.html>
- Wikipedia, “Typestate analysis”। <https://en.wikipedia.org/wiki/Typestate_analysis>
- Wikipedia, “Session type”। <https://en.wikipedia.org/wiki/Session_type>
- TypeScript Handbook, “More on Functions” (एक फ़ंक्शन में `this` घोषित करना)। <https://www.typescriptlang.org/docs/handbook/2/functions.html>
