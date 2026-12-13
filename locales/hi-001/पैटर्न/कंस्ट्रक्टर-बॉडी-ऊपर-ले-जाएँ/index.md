---
title: कंस्ट्रक्टर बॉडी ऊपर ले जाएँ
slug: कंस्ट्रक्टर-बॉडी-ऊपर-ले-जाएँ
category: refactorings
kind: refactoring
summary: उस initialization कोड को जिसे कई subclass constructors दोहराते हैं superclass constructor में ले जाएँ, और हर subclass को एक super call के ज़रिए उस तक पहुँचने दें।
aliases:
  - कंस्ट्रक्टर बॉडी को ऊपर खींचें
  - Pull Up Constructor Body
tags:
  - refactoring
  - inheritance
  - constructors
  - duplication
related:
  - मेथड-ऊपर-ले-जाएँ
  - फ़ील्ड-ऊपर-ले-जाएँ
  - सुपरक्लास-निकालें
  - कंस्ट्रक्टर-को-फ़ैक्टरी-फ़ंक्शन-से-बदलें
  - डुप्लिकेट-कोड
  - फ़ील्ड-नीचे-ले-जाएँ
  - टेम्पलेट-मेथड
---
# कंस्ट्रक्टर बॉडी ऊपर ले जाएँ

## सारांश

Pull Up Constructor Body उन कथनों को जिन्हें कई subclass [constructors](https://en.wikipedia.org/wiki/Constructor_(object-oriented_programming)) दोहराते हैं superclass constructor में ले जाता है, फिर उन्हें हर subclass में एक `super(...)` call से बदलता है जो आवश्यक arguments पास करती है। यह [मेथड ऊपर ले जाएँ](../मेथड-ऊपर-ले-जाएँ/) का constructor संस्करण है, और इसे अपनी प्रविष्टि की ज़रूरत है क्योंकि constructors विशेष नियमों का पालन करते हैं: वे सामान्य methods की तरह inherit या override नहीं होते, और भाषा प्रतिबंधित करती है कि आप parent को call करने से पहले और बाद में क्या कर सकते हैं।

## प्रेरणा

जब sibling subclasses हर एक अपने constructors में एक ही fields set करती हैं, एक ही inputs validate करती हैं, या एक ही सहयोगी के साथ स्वयं को register करती हैं, तो आपके पास उस स्थान पर [डुप्लिकेट कोड](../डुप्लिकेट-कोड/) है जहाँ यह सबसे ख़तरनाक है। constructors एक object के [invariants](https://en.wikipedia.org/wiki/Class_invariant) स्थापित करते हैं। अगर एक subclass एक email पते को trim और lowercase करना भूल जाती है जिसे अन्य सामान्यीकृत करती हैं, तो उस subclass का हर object जन्म से सूक्ष्म रूप से टूटा है, और bug अपने कारण से बहुत दूर दिखता है।

सामान्य methods के लिए, आप बस [मेथड ऊपर ले जाएँ](../मेथड-ऊपर-ले-जाएँ/) लागू करेंगे। constructors अलग हैं, जैसा Fowler बताते हैं। एक subclass constructor हमेशा अपने parent का constructor चलाता है, इसलिए आप इसे हटाकर एक constructor body “inherit” नहीं कर सकते। आपको साझा कथनों को superclass constructor में ले जाना होगा और इसे स्पष्ट रूप से call करना होगा। और क्रम की बाधाएँ हैं:

- TypeScript और JavaScript में, एक derived class को `this` को छूने से पहले `super(...)` call करना होगा। TypeScript तब और भी सख़्त है जब class में parameter properties या initialized fields हों: यह `super` को `this` को संदर्भित करने वाले किसी भी कोड से पहले आने की आवश्यकता रखता है।
- superclass constructor subclass के अपने field initializers से पहले चलता है। ES2022 class field semantics के अंतर्गत, `readonly channel = "sms"` जैसा एक subclass field तब तक मौजूद नहीं होता जब parent constructor चलता है।

ये नियम refactoring को आकार देते हैं। वे कथन जो केवल constructor arguments का उपयोग करते हैं parent में जा सकते हैं और पहले चल सकते हैं। वे कथन जो subclass state पर निर्भर करते हैं parent constructor में नहीं चल सकते, क्योंकि वह state अभी मौजूद नहीं है। उनके लिए, Fowler की तकनीक साझा कोड को एक सामान्य method में निकालना, उस method को ऊपर खींचना, और इसे हर subclass constructor से सही बिंदु पर call करना है, जब subclass ने वह set कर लिया हो जिसकी इसे ज़रूरत है।

अगर constructors इतने अलग हैं कि इनमें से कुछ भी साफ़ तरीके से काम नहीं करता, तो यह एक संकेत है। [कंस्ट्रक्टर को फ़ैक्टरी फ़ंक्शन से बदलें](../कंस्ट्रक्टर-को-फ़ैक्टरी-फ़ंक्शन-से-बदलें/) आपको constructor क्रम से लड़े बिना साझा निर्माण तर्क को सादे कोड के रूप में लिखने देता है, और यह सामान्य बच निकलने का रास्ता है।

## प्रक्रिया

1. **अगर कोई नहीं है तो एक superclass constructor परिभाषित करें।** सुनिश्चित करें कि हर subclass constructor इसे `super(...)` के साथ call करता है।
2. **सामान्य कथनों को `super` call के ठीक बाद तक ऊपर ले जाने के लिए [स्टेटमेंट खिसकाएँ](../स्टेटमेंट-खिसकाएँ/) का उपयोग करें** हर subclass constructor में। परीक्षण चलाएँ। अगर एक सामान्य कथन ऊपर नहीं खिसक सकता क्योंकि यह किसी ऐसी चीज़ पर निर्भर करता है जिसे subclass पहले set करती है, तो इसे चरण 6 के लिए छोड़ दें।
3. **सामान्य कथनों को superclass constructor में ले जाएँ।** किसी भी constructor arguments के लिए जिनका कथन उपयोग करते हैं superclass constructor parameters जोड़ें, और उन्हें `super` call में पास करें।
4. **ले जाए गए कथनों को हर subclass constructor से हटाएँ।** परीक्षण चलाएँ।
5. **उन fields को ऊपर खींचें** जिन्हें ले जाए गए कथन assign करते हैं, अगर वे अभी भी subclasses में घोषित हैं, [फ़ील्ड ऊपर ले जाएँ](../फ़ील्ड-ऊपर-ले-जाएँ/) का उपयोग करके। ES2022 पुनर्परिभाषा जाल से बचने के लिए subclass घोषणाओं को पूरी तरह हटाएँ।
6. **उस सामान्य कोड के लिए जिसे subclass-विशिष्ट setup के बाद चलना होगा,** हर subclass में इस पर [फ़ंक्शन निकालें](../फ़ंक्शन-निकालें/) लागू करें, निकाले गए method को एक ही नाम देते हुए, फिर इसे superclass में ले जाने के लिए [मेथड ऊपर ले जाएँ](../मेथड-ऊपर-ले-जाएँ/) का उपयोग करें। हर subclass constructor इसे अपने अंतिम कथन के रूप में call करता है।
7. **हर बदलाव के बाद परीक्षण चलाएँ,** और commit करें।

## उदाहरण

एक messaging सर्विस email और SMS (Short Message Service) द्वारा सूचनाएँ भेजती है। दो subclasses महीनों के अंतर पर लिखी गई थीं, और उनके constructors भारी रूप से ओवरलैप करते हैं।

```typescript
type Priority = "low" | "normal" | "urgent";

abstract class Notification {
  id!: string;
  tenantId!: string;
  createdAt!: Date;
  priority!: Priority;

  abstract maxBodyLength(): number;
}

class EmailNotification extends Notification {
  readonly to: string;
  readonly subject: string;
  readonly body: string;

  constructor(tenantId: string, to: string, subject: string, body: string, urgent: boolean) {
    super();
    if (!tenantId.trim()) throw new Error("tenantId is required");
    this.id = crypto.randomUUID();
    this.tenantId = tenantId;
    this.createdAt = new Date();
    this.to = to.trim().toLowerCase();
    this.subject = subject;
    this.body = body;
    if (this.body.length > this.maxBodyLength()) throw new Error("body too long");
    this.priority = urgent ? "urgent" : this.body.length > 10_000 ? "low" : "normal";
  }

  maxBodyLength(): number {
    return 100_000;
  }
}

class SmsNotification extends Notification {
  readonly phoneNumber: string;
  readonly body: string;

  constructor(tenantId: string, phoneNumber: string, body: string, urgent: boolean) {
    super();
    if (tenantId.trim() === "") throw new Error("tenantId is required");
    this.tenantId = tenantId;
    this.id = crypto.randomUUID();
    this.createdAt = new Date();
    this.phoneNumber = phoneNumber.replace(/[^\d+]/g, "");
    this.body = body;
    if (this.body.length > this.maxBodyLength()) throw new Error("body too long");
    this.priority = urgent ? "urgent" : "normal";
  }

  maxBodyLength(): number {
    return 1_600;
  }
}
```

superclass compiler को “एक subclass इसे set करेगी” बताने के लिए definite assignment assertions (`!`) का उपयोग करती है, जो एक संकेत है कि initialization superclass में होना चाहिए। tenant जाँच, ID, tenant, और timestamp दोनों में एक ही हैं। body लंबाई जाँच एक ही आकार की है, लेकिन यह `body` और `maxBodyLength()` पर निर्भर करती है, जो subclass के हैं। priority नियम भिन्न हैं।

**चरण 1: सामान्य कथनों को ऊपर खिसकाएँ।** `SmsNotification` में, `id` और `tenantId` पंक्तियों की अदला-बदली करें ताकि दोनों constructors `super()` के बाद एक ही चार कथनों से शुरू हों, और tenant जाँचों को समान बनाएँ। परीक्षण चलाएँ।

**चरण 2: उन्हें superclass constructor में ले जाएँ।** कथन केवल `tenantId` argument का उपयोग करते हैं, इसलिए वे subclass के कुछ भी करने से पहले चल सकते हैं।

```typescript
abstract class Notification {
  readonly id: string;
  readonly tenantId: string;
  readonly createdAt: Date;
  priority: Priority = "normal";

  protected constructor(tenantId: string) {
    if (!tenantId.trim()) throw new Error("tenantId is required");
    this.id = crypto.randomUUID();
    this.tenantId = tenantId;
    this.createdAt = new Date();
  }

  abstract maxBodyLength(): number;
  abstract readonly body: string;
}
```

fields को अब `!` की ज़रूरत नहीं है, और वे `readonly` बन सकते हैं, क्योंकि superclass अब गारंटी देती है कि वे set हैं। constructor `protected` है क्योंकि केवल subclasses को इसे call करना चाहिए।

**चरण 3: उस कोड को संभालें जिसे बाद में चलना होगा।** body-लंबाई जाँच superclass constructor में नहीं जा सकती: जब वह constructor चलता है, subclass ने अभी `body` assign नहीं किया है। वहाँ `this.maxBodyLength()` को call करना यहाँ संयोग से काम करेगा, क्योंकि यह एक constant return करता है, लेकिन `this.body` पढ़ने पर `undefined` दिखेगा। इसलिए जाँच को दोनों subclasses में एक ही नाम वाले एक method में निकालें, इसे ऊपर खींचें, और इसे हर subclass constructor के अंत में call करें।

```typescript
abstract class Notification {
  // ...fields and constructor as above

  protected validateBody(): void {
    if (this.body.length > this.maxBodyLength()) {
      throw new Error(`body exceeds ${this.maxBodyLength()} characters`);
    }
  }
}

class EmailNotification extends Notification {
  readonly to: string;

  constructor(tenantId: string, to: string, readonly subject: string, readonly body: string, urgent: boolean) {
    super(tenantId);
    this.to = to.trim().toLowerCase();
    this.validateBody();
    this.priority = urgent ? "urgent" : body.length > 10_000 ? "low" : "normal";
  }

  maxBodyLength(): number {
    return 100_000;
  }
}

class SmsNotification extends Notification {
  readonly phoneNumber: string;

  constructor(tenantId: string, phoneNumber: string, readonly body: string, urgent: boolean) {
    super(tenantId);
    this.phoneNumber = phoneNumber.replace(/[^\d+]/g, "");
    this.validateBody();
    if (urgent) this.priority = "urgent";
  }

  maxBodyLength(): number {
    return 1_600;
  }
}
```

उपयोग अपरिवर्तित है:

```typescript
const outbox: Notification[] = [
  new EmailNotification("acme", " Ops@Acme.Example ", "Disk usage at 91%", "Volume /data on db-2 ...", true),
  new SmsNotification("acme", "+1 (555) 010-4477", "db-2 disk at 91%", true),
];

for (const n of outbox) {
  console.log(n.id, n.tenantId, n.priority, n.createdAt.toISOString());
}
```

priority नियम subclasses में रहे क्योंकि वे भिन्न हैं। उन्हें बाद में एक abstract `defaultPriority()` hook के साथ एक [टेम्पलेट मेथड](../टेम्पलेट-मेथड/) के रूप में ऊपर खींचा जा सकता है, लेकिन यह एक design निर्णय है, हटाने के लिए एक duplicate नहीं।

## कब उपयोग करें

- **जब सबक्लास कंस्ट्रक्टर्स एक ही असाइनमेंट दोहराते हैं।** हर सबक्लास में आईडी, टाइमस्टैम्प, स्वामी, या टेनेंट सेट करना क्लासिक संकेत है।
- **जब सबक्लास कंस्ट्रक्टर्स एक ही वैलिडेशन दोहराते हैं।** इसे ऊपर ले जाने का मतलब है कि एक नई सबक्लास इसे भूल नहीं सकती, जो क्लास के इनवेरिएंट्स की रक्षा करता है।
- **जब सुपरक्लास अपने फ़ील्ड्स को इनिशियलाइज़ करने के लिए सबक्लासेस पर निर्भर करती है।** सुपरक्लास फ़ील्ड्स पर डेफ़िनिट असाइनमेंट असर्शन, या ऐसे फ़ील्ड जो कभी वास्तव में अपरिभाषित नहीं होते, सुझाते हैं कि पैरेंट को अपना इनिशियलाइज़ेशन स्वयं रखना चाहिए।
- **[फ़ील्ड ऊपर ले जाएँ](../फ़ील्ड-ऊपर-ले-जाएँ/) के बाद।** एक बार फ़ील्ड पैरेंट में रहता है, उसका इनिशियलाइज़ेशन भी आमतौर पर वहीं होना चाहिए।
- **[सुपरक्लास निकालें](../सुपरक्लास-निकालें/) के बाद।** नया पैरेंट आमतौर पर बिना कंस्ट्रक्टर के शुरू होता है; यह वह तरीका है जिससे इसे एक मिलता है।

## कब उपयोग न करें

- **जब साझा कोड subclass state पर निर्भर करता है।** इसे superclass constructor में न ले जाएँ, और superclass constructor से override योग्य methods को call न करें जो subclass fields पढ़ते हैं। वे fields अभी initialize नहीं हुए हैं। इसके बजाय प्रक्रिया से निकालें-और-method-ऊपर-खींचें भिन्नता का उपयोग करें।
- **जब constructors केवल एक जैसे दिखते हैं।** दो subclasses दोनों आज असंबंधित कारणों से `priority = "normal"` set कर सकती हैं। अगर डिफ़ॉल्ट के अलग होने की उम्मीद है, तो उन्हें छोड़ दें।
- **जब निर्माण तर्क जटिल या सशर्त है।** अगर कौन से fields set होते हैं यह inputs पर निर्भर करता है, या निर्माण में एक subclass चुनना शामिल है, तो एक constructor ग़लत घर है। [कंस्ट्रक्टर को फ़ैक्टरी फ़ंक्शन से बदलें](../कंस्ट्रक्टर-को-फ़ैक्टरी-फ़ंक्शन-से-बदलें/) का उपयोग करें, जो स्वतंत्र रूप से कोड साझा कर सकता है।
- **जब superclass constructor को कई parameters की ज़रूरत होगी।** पाँच assignments को ऊपर खींचना हर subclass में `super` call को एक सात-argument सूची में बदल सकता है। एक options object पास करने पर विचार करें, या जाँचें कि क्या वे fields superclass में होने भी चाहिए।
- **जब आप superclass को नहीं बदल सकते।** framework base classes और अन्य टीमों की classes पहुँच से बाहर हैं। अपनी स्वयं की मध्यवर्ती class प्रस्तुत करें, या एक helper function के ज़रिए setup साझा करें।

## संबंधित पैटर्न

- [मेथड ऊपर ले जाएँ](../मेथड-ऊपर-ले-जाएँ/): सामान्य methods के लिए सामान्य संस्करण, और उस साझा कोड के लिए उपयोग किया जाने वाला उपकरण जिसे subclass setup के बाद चलना होगा।
- [फ़ील्ड ऊपर ले जाएँ](../फ़ील्ड-ऊपर-ले-जाएँ/): आमतौर पर ठीक पहले या बाद में किया जाता है, ताकि parent उन fields को घोषित करे जिन्हें यह अब initialize करता है।
- [सुपरक्लास निकालें](../सुपरक्लास-निकालें/): वह superclass बनाता है जिसका constructor साझा body प्राप्त करता है।
- [कंस्ट्रक्टर को फ़ैक्टरी फ़ंक्शन से बदलें](../कंस्ट्रक्टर-को-फ़ैक्टरी-फ़ंक्शन-से-बदलें/): विकल्प जब constructor क्रम नियम रास्ते में आते हैं।
- [स्टेटमेंट खिसकाएँ](../स्टेटमेंट-खिसकाएँ/): सामान्य कथनों को ले जाने से पहले उन्हें पंक्तिबद्ध करने के लिए उपयोग किया जाता है।
- [डुप्लिकेट कोड](../डुप्लिकेट-कोड/): हटाई जा रही smell।
- [टेम्पलेट मेथड](../टेम्पलेट-मेथड/): अगला कदम अगर शेष अंतर परिवर्तनशील कदमों वाले एक निश्चित ढाँचे में फ़िट होते हैं।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018। अध्याय 12, “Dealing with Inheritance”, उस भिन्नता सहित जो निर्माण-पश्चात कोड को निकालती और ऊपर खींचती है। <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, “Pull Up Constructor Body”, Refactoring catalog, refactoring.com। <https://refactoring.com/catalog/pullUpConstructorBody.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, पहला संस्करण (Kent Beck, John Brant, William Opdyke, और Don Roberts के साथ), Addison-Wesley, 1999। Java उदाहरणों के साथ मूल प्रविष्टि।
- Joshua Bloch, *Effective Java*, तीसरा संस्करण, Addison-Wesley, 2018। Item 19 चेतावनी देता है कि constructors को override योग्य methods को invoke नहीं करना चाहिए, वही ख़तरा जो इस refactoring को आकार देता है।
- TypeScript Handbook, “Classes”, constructors, `super` calls, और parameter properties को कवर करते हुए। <https://www.typescriptlang.org/docs/handbook/2/classes.html>
- MDN Web Docs, “super”। <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/super>
- MDN Web Docs, “Public class fields”, जो समझाता है कि derived class fields `super` call के सापेक्ष कब initialize होते हैं। <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Classes/Public_class_fields>
- Wikipedia, “Constructor (object-oriented programming)”। <https://en.wikipedia.org/wiki/Constructor_(object-oriented_programming)>
