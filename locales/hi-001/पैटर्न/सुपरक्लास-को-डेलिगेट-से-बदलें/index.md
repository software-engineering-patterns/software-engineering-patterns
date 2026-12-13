---
title: सुपरक्लास को डेलिगेट से बदलें
slug: सुपरक्लास-को-डेलिगेट-से-बदलें
category: refactorings
kind: refactoring
summary: जब एक class एक ऐसी superclass से inherit करती है जिसका interface उसमें फ़िट नहीं होता, तो inherit करना बंद करें और इसके बजाय पूर्व superclass का एक instance रखें, केवल उन operations को अग्रेषित करते हुए जो अर्थपूर्ण हैं।
aliases:
  - सुपरक्लास को डेलीगेट से बदलें
  - इनहेरिटेंस को डेलीगेशन से बदलें
  - Replace Superclass with Delegate
  - Replace Inheritance with Delegation
tags:
  - refactoring
  - inheritance
  - composition
  - delegation
  - encapsulation
related:
  - सबक्लास-को-डेलिगेट-से-बदलें
  - इनहेरिटेंस-के-बजाय-कंपोज़िशन
  - लिस्कोव-प्रतिस्थापन-सिद्धांत
  - अस्वीकृत-विरासत
  - डेलिगेशन
  - सुपरक्लास-निकालें
  - मिडिल-मैन
  - मिडिल-मैन-हटाएँ
---
# सुपरक्लास को डेलिगेट से बदलें

## सारांश

Replace Superclass with Delegate एक `extends` संबंध को हटाता है जिसे कभी inheritance नहीं होना चाहिए था। पूर्व subclass को पूर्व superclass का एक instance रखने वाला एक private field मिलता है और यह उसे केवल वे operations अग्रेषित करती है जो subclass के लिए अर्थपूर्ण हैं; बाक़ी सब इसके interface का भाग होना बंद कर देता है। Martin Fowler की *Refactoring* के पहले संस्करण में यह Replace Inheritance with Delegation था। दूसरे संस्करण ने इसका नाम बदला और इसे [सबक्लास को डेलिगेट से बदलें](../सबक्लास-को-डेलिगेट-से-बदलें/) के साथ जोड़ा।

## प्रेरणा

inheritance एक वादा है। जब `AuditLog extends Array<AuditEntry>` कोड कहता है “एक audit log एक array है, और आप इसके साथ वह सब कुछ कर सकते हैं जो आप एक array के साथ कर सकते हैं”। इसमें `splice`, `pop`, `sort`, `reverse`, `fill`, और `length = 0` set करना शामिल है। एक append-only audit log के लिए, इनमें से हर एक सबूत नष्ट करने का एक तरीका है। subclass ने मुट्ठी भर methods का पुन: उपयोग करने के लिए एक बड़ा, परिवर्तनशील interface inherit किया, और ऐसा करके अपने invariants पर नियंत्रण छोड़ दिया।

यह inheritance के ग़लत होने का क्लासिक तरीका है: एक type संबंध के रूप में सजा कार्यान्वयन का पुन: उपयोग। Fowler का अपना उदाहरण एक list को subclass करके बनाया गया एक stack है, जो उन list operations को उजागर करता है जो stack के नियमों को तोड़ते हैं। Java standard library में पाठ्यपुस्तक मामला है: `java.util.Stack` `Vector` को extend करता है, इसलिए एक stack आपको एक मनमाने index पर insert करने देता है। Joshua Bloch इसे, `Hashtable` को extend करने वाले `Properties` के साथ, *Effective Java* में उस inheritance के उदाहरण के रूप में उद्धृत करते हैं जिसे composition होना चाहिए था।

निदान प्रश्न [लिस्कोव प्रतिस्थापन सिद्धांत](../लिस्कोव-प्रतिस्थापन-सिद्धांत/) है: क्या superclass का हर उपयोग subclass का एक instance स्वीकार कर सकता है और फिर भी सही हो सकता है? अगर वहाँ एक `AuditLog` प्रतिस्थापित करना जहाँ कोड एक `Array` की अपेक्षा करता है उस कोड को चुपचाप log तोड़ने देगा, तो subclass एक सच्चा subtype नहीं है। वही संकेत [अस्वीकृत विरासत](../अस्वीकृत-विरासत/) smell के रूप में दिखता है: subclass inherited methods को “not supported” throw करने के लिए override करती है, या बस उम्मीद करती है कि कोई उन्हें call न करे।

द्वितीयक कारण भी हैं:

- **किसी और की class से कसा coupling।** एक ऐसी class को subclass करना जो आपकी नहीं है आपके कोड को इसके आंतरिक व्यवहार से बाँधता है। एक library upgrade जो बदलता है कि एक method दूसरे को कैसे call करता है आपके overrides को तोड़ सकता है: [fragile base class](https://en.wikipedia.org/wiki/Fragile_base_class) समस्या।
- **inheritance स्थान का कहीं और बेहतर उपयोग होता है।** TypeScript में एकल inheritance है। एक class जो अपना एकमात्र `extends` utility कोड उधार लेने पर ख़र्च करती है इसका उपयोग एक अर्थपूर्ण domain hierarchy के लिए नहीं कर सकती।
- **superclass ग़लत आकार की है।** आप पाँच operations चाहते हैं; parent के पास पचास हैं। delegation आपको ठीक पाँच प्रकाशित करने देता है।

Fowler इस बारे में भी स्पष्ट हैं कि यह कब *नहीं* करना है। अगर subclass वास्तव में एक subtype है, और हर inherited method अर्थपूर्ण है, तो inheritance सरल और बेहतर विकल्प है। वे वहाँ inheritance से शुरू करने की सिफ़ारिश करते हैं जहाँ यह फ़िट होता है और इस refactoring के लिए हाथ बढ़ाने की जब यह चुभने लगे।

**यह Replace Subclass with Delegate से कैसे भिन्न है।** [सबक्लास को डेलिगेट से बदलें](../सबक्लास-को-डेलिगेट-से-बदलें/) में संबंध ठोस है लेकिन बहुत कठोर, इसलिए subclass का *variant व्यवहार* parent के स्वामित्व वाले एक delegate में जाता है। यहाँ संबंध स्वयं ग़लत है, इसलिए *parent* child के स्वामित्व वाला एक delegate बन जाता है।

## प्रक्रिया

ये कदम Fowler के दूसरे संस्करण का पालन करते हैं। हर कदम के बाद परीक्षण करें।

1. **subclass में एक field बनाएँ जो superclass के एक नए instance को संदर्भित करता है।** इसे constructor में initialize करें। अभी के लिए class superclass को extend भी करती है और एक रखती भी है।
2. **superclass के हर उस तत्व के लिए जिसका clients वास्तव में उपयोग करते हैं, subclass में एक forwarding function लिखें** जो delegate field पर वही चीज़ call करता है। तार्किक रूप से संबंधित समूहों को एक साथ अग्रेषित करें और हर समूह के बाद परीक्षण करें। superclass methods जिन्हें subclass स्वयं `this` या `super` के ज़रिए call करती है उन्हें भी forwarding की ज़रूरत है।
3. **तय करें कि क्या अग्रेषित नहीं करना है।** कुछ भी जो callers को subclass के invariants तोड़ने देगा बाहर छोड़ा जाता है। यह refactoring का बिंदु है, एक दुष्प्रभाव नहीं।
4. **inheritance कड़ी हटाएँ।** `extends` (और कोई भी `super(...)` call) हटाएँ। compiler अब एक inherited member के हर शेष उपयोग को सूचीबद्ध करता है जिसे आपने अग्रेषित नहीं किया; हर एक को अग्रेषित करके या caller को बदलकर ठीक करें।
5. **परीक्षण करें।**

जब forwarding methods ढेर हो जाते हैं, तो इस तथ्य का उपयोग करें कि एक [मिडिल मैन](../मिडिल-मैन/) अब दृश्य है। कुछ callers को एक अग्रेषित सामान्य method के बजाय एक संकीर्ण domain method से बेहतर सेवा मिल सकती है, और कभी-कभी सही उत्तर एक getter है जो एक read-only view देता है।

## उदाहरण

एक compliance टीम ने विशेषाधिकार प्राप्त कार्यों के एक append-only log के लिए कहा। पहले कार्यान्वयन ने एक शॉर्टकट लिया।

```typescript
interface AuditEntry {
  at: Date;
  actorId: string;
  action: "refund.issued" | "user.role_changed" | "export.downloaded";
  targetId: string;
}

export class AuditLog extends Array<AuditEntry> {
  record(actorId: string, action: AuditEntry["action"], targetId: string): void {
    this.push({ at: new Date(), actorId, action, targetId });
  }

  byActor(actorId: string): AuditEntry[] {
    return this.filter((e) => e.actorId === actorId);
  }
}

const log = new AuditLog();
log.record("u-17", "refund.issued", "ORD-501");
log.record("u-42", "export.downloaded", "report-q2");

// All of these compile and "work":
log.splice(0, 1);          // erases the refund record
log.length = 0;            // erases everything
log[0] = { ...log[0]!, actorId: "u-99" }; // rewrites history
```

एक शांत bug भी है। `filter` और `map` जैसे array methods अपने परिणाम बनाने के लिए `Symbol.species` का उपयोग करते हैं, इसलिए `byActor` में `this.filter(...)` वास्तव में एक `AuditLog` return करता है, subclass के ज़रिए बनाया गया, एक सादा array नहीं। यह अधिकांश पाठकों को आश्चर्यचकित करता है और एक से अधिक serializer को तोड़ चुका है। inheritance कड़ी लेखक के इरादे से कहीं अधिक कर रही है।

**चरण 1 से 3: एक array रखें, जो अर्थपूर्ण है उसे अग्रेषित करें।** clients केवल record, iterate, गिनती, और actor द्वारा छानते हैं। वे प्रकाशित करने वाले operations हैं। index या length द्वारा परिवर्तन नहीं।

**चरण 4: `extends` हटाएँ।**

```typescript
export class AuditLog implements Iterable<Readonly<AuditEntry>> {
  readonly #entries: AuditEntry[] = [];

  record(actorId: string, action: AuditEntry["action"], targetId: string, at: Date = new Date()): void {
    const last = this.#entries.at(-1);
    if (last && at < last.at) throw new Error("Audit entries must be recorded in time order");
    this.#entries.push(Object.freeze({ at, actorId, action, targetId }));
  }

  get size(): number {
    return this.#entries.length;
  }

  byActor(actorId: string): readonly Readonly<AuditEntry>[] {
    return this.#entries.filter((e) => e.actorId === actorId);
  }

  [Symbol.iterator](): Iterator<Readonly<AuditEntry>> {
    return this.#entries[Symbol.iterator]();
  }
}

const log = new AuditLog();
log.record("u-17", "refund.issued", "ORD-501");
log.record("u-42", "export.downloaded", "report-q2");

for (const entry of log) {
  console.log(entry.at.toISOString(), entry.actorId, entry.action, entry.targetId);
}
console.log(log.size, log.byActor("u-17").length); // 2 1

// log.splice(0, 1);  // error: Property 'splice' does not exist on type 'AuditLog'
// log.length = 0;    // error: Property 'length' does not exist on type 'AuditLog'
```

delegate field एक JavaScript private field (`#entries`) का उपयोग करता है, इसलिए यह runtime पर private है और केवल compile time पर नहीं। iteration `Symbol.iterator` के ज़रिए अग्रेषित होता है, जिसका मतलब है कि `for...of`, spread, और `Array.from(log)` अभी भी उन clients के लिए काम करते हैं जिन्हें उनकी ज़रूरत है; उन्हें एक प्रति मिलती है, log नहीं। `size` getter `length` को एक read-only नाम से बदलता है। और अब जब class अपने interface की स्वामी है, `record` में समय-क्रम invariant जोड़ना एक पंक्ति है, जहाँ पहले कोई भी caller `push` के साथ इसे दरकिनार कर सकता था।

कुछ callers शिकायत करेंगे कि उन्होंने हाल की गतिविधि दिखाने के लिए `log.slice(-50)` का उपयोग किया। यह करने लायक एक अच्छी बातचीत है: एक `recent(count)` method जोड़ें जो कहता है कि उनका क्या मतलब है, `slice` को अग्रेषित करने और सामान्य interface को फिर से खोलने के बजाय।

## कब उपयोग करें

- **जब सबक्लास टूट जाएगी अगर कॉलर्स कुछ इनहेरिटेड मेथड्स का उपयोग करें।** अपेंड-ओनली लॉग, सीमित कतारें, स्टैक, क्रमबद्ध कलेक्शन, और संख्या-जैसी क्लासेस को एक्सटेंड करने वाले मनी मान विशिष्ट हैं।
- **जब सबक्लास इनहेरिटेड मेथड्स को “समर्थित नहीं” थ्रो करने के लिए ओवरराइड करती है।** यह एक [अस्वीकृत विरासत](../अस्वीकृत-विरासत/) है, और डेलीगेशन ओवरराइड्स की ज़रूरत को हटाता है।
- **जब सबक्लास एक ऐसी क्लास को एक्सटेंड करती है जिसे यह नियंत्रित नहीं करती।** फ़्रेमवर्क कलेक्शन, तृतीय-पक्ष क्लाइंट, और बिल्ट-इन संस्करणों के बीच बदलते हैं। एक को रखना एक होने से सुरक्षित है।
- **जब सुपरक्लास के इंटरफ़ेस का केवल एक छोटा भाग प्रासंगिक है।** पचास के बजाय पाँच मेथड प्रकाशित करना क्लास को समझना और बदलना आसान बनाता है।
- **जब आपको एक वास्तविक डोमेन संबंध के लिए इनहेरिटेंस स्थान की ज़रूरत है।** इसे मुक्त करना एक बाद के [सुपरक्लास निकालें](../सुपरक्लास-निकालें/) को कुछ अर्थपूर्ण व्यक्त करने देता है।

## कब उपयोग न करें

- **जब subclass वास्तव में एक प्रतिस्थापनीय subtype है।** अगर हर inherited operation अर्थपूर्ण है और subclass के नियमों को रखता है, तो inheritance सरल है और आप बेकार में forwarding कोड लिख रहे होंगे।
- **जब superclass का interface बड़ा है और clients इसके अधिकांश का उपयोग करते हैं।** चालीस methods को अग्रेषित करना एक [मिडिल मैन](../मिडिल-मैन/) उत्पन्न करता है, और हर नए superclass method को एक और forwarder की ज़रूरत है। इसे यांत्रिक रूप से लपेटने के बजाय design पर पुनर्विचार करें।
- **जब frameworks को inheritance की आवश्यकता है।** कुछ frameworks prototype chain के ज़रिए व्यवहार खोजते हैं, या अपनी base class के विरुद्ध `instanceof` जाँचों की ज़रूरत रखते हैं। delegation उस अनुबंध को तोड़ सकता है।
- **जब समस्या कठोरता है, ग़लत subtyping नहीं।** अगर subclass अपने parent का एक वैध प्रकार है लेकिन आपको इसे runtime पर बदलने या variants को संयोजित करने की ज़रूरत है, तो इसके बजाय [सबक्लास को डेलिगेट से बदलें](../सबक्लास-को-डेलिगेट-से-बदलें/) का उपयोग करें।

## उलटी रीफ़ैक्टरिंग

*Refactoring* के पहले संस्करण में Replace Delegation with Inheritance था, एक ऐसी class के लिए जो अपने delegate को इतनी पूरी तरह से अग्रेषित करती है कि यह उसे extend भी कर सकती है। दूसरे संस्करण ने इसे हटा दिया, हालाँकि चाल अभी भी वैध है जब delegate का पूरा interface चाहिए और “है” संबंध सच है। अधिक बार, अगर forwarding भारी हो जाती है, तो [मिडिल मैन हटाएँ](../मिडिल-मैन-हटाएँ/) clients को सीधे delegate से बात करने देता है।

## संबंधित पैटर्न

- [सबक्लास को डेलिगेट से बदलें](../सबक्लास-को-डेलिगेट-से-बदलें/): दर्पण चाल, ठोस लेकिन कठोर subclass संबंधों के लिए।
- [इनहेरिटेंस के बजाय कंपोज़िशन](../इनहेरिटेंस-के-बजाय-कंपोज़िशन/): वह सिद्धांत जिसे यह refactoring लागू करती है।
- [लिस्कोव प्रतिस्थापन सिद्धांत](../लिस्कोव-प्रतिस्थापन-सिद्धांत/): वह परीक्षण जो आपको बताता है कि एक superclass संबंध ग़लत है।
- [अस्वीकृत विरासत](../अस्वीकृत-विरासत/): एक ऐसी subclass की smell जो वह नहीं चाहती जो यह inherit करती है।
- [डेलिगेशन](../डेलिगेशन/): तंत्र, एक object रखना और उसे अग्रेषित करना।
- [मिडिल मैन](../मिडिल-मैन/) और [मिडिल मैन हटाएँ](../मिडिल-मैन-हटाएँ/): बहुत अधिक forwarding का जोखिम, और इसका समाधान।
- [सुपरक्लास निकालें](../सुपरक्लास-निकालें/): मुक्त किए गए inheritance स्थान के साथ आप क्या कर सकते हैं।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018। अध्याय 12, “Dealing with Inheritance”, Replace Superclass with Delegate को कवर करता है। <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, “Replace Superclass with Delegate”, Refactoring catalog, refactoring.com। <https://refactoring.com/catalog/replaceSuperclassWithDelegate.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, पहला संस्करण (Kent Beck, John Brant, William Opdyke, और Don Roberts के साथ), Addison-Wesley, 1999। मूल Replace Inheritance with Delegation और इसका उलटा।
- Joshua Bloch, *Effective Java*, तीसरा संस्करण, Addison-Wesley, 2018। Item “Favor composition over inheritance”, Java platform से `Stack` और `Properties` उदाहरणों सहित।
- Barbara H. Liskov और Jeannette M. Wing, “A Behavioral Notion of Subtyping”, *ACM Transactions on Programming Languages and Systems*, 16(6), 1994। <https://doi.org/10.1145/197320.197383>
- Erich Gamma, Richard Helm, Ralph Johnson, और John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994। class inheritance की तुलना में object composition का पक्ष।
- MDN Web Docs, “Symbol.species”। <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Symbol/species>
- MDN Web Docs, “Private properties”। <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Classes/Private_properties>
- Wikipedia, “Composition over inheritance”। <https://en.wikipedia.org/wiki/Composition_over_inheritance>
