---
title: प्रिमिटिव को ऑब्जेक्ट से बदलें
slug: प्रिमिटिव-को-ऑब्जेक्ट-से-बदलें
category: refactorings
kind: refactoring
summary: domain अर्थ ले जाने वाले एक primitive मान, जैसे एक priority, एक email पता, या एक राशि, को अपनी एक छोटी class में लपेटें ताकि उस मान के नियमों और व्यवहार का एक घर हो।
aliases:
  - प्रिमिटिव को ऑब्जेक्ट से बदलें
  - डेटा मान को ऑब्जेक्ट से बदलें
  - टाइप कोड को क्लास से बदलें
  - Replace Primitive with Object
  - Replace Data Value with Object
  - Replace Type Code with Class
tags:
  - refactoring
  - encapsulation
  - value-objects
  - domain-modeling
related:
  - प्रिमिटिव-ऑब्सेशन
  - वैल्यू-ऑब्जेक्ट
  - रेफ़रेंस-को-वैल्यू-में-बदलें
  - वैल्यू-को-रेफ़रेंस-में-बदलें
  - टाइप-कोड-को-सबक्लास-से-बदलें
  - पैरामीटर-ऑब्जेक्ट-लाएँ
  - वेरिएबल-एनकैप्सुलेट-करें
  - ब्रांडेड-टाइप
---
# प्रिमिटिव को ऑब्जेक्ट से बदलें

## सारांश

Replace Primitive with Object एक मान लेता है जिसे कोड एक ख़ाली string या संख्या के रूप में संग्रहीत करता है, जैसे एक ticket priority, एक phone number, या एक तापमान, और इसे एक छोटी class में लपेटता है। class वह अकेला स्थान बन जाती है जहाँ मान validate, तुलना, format, और रूपांतरित होता है। यह [प्रिमिटिव ऑब्सेशन](../प्रिमिटिव-ऑब्सेशन/) का मानक इलाज है, और सामान्य तरीका जिससे एक codebase अपने पहले [value objects](https://en.wikipedia.org/wiki/Value_object) उगाता है। Martin Fowler की *Refactoring* के पहले संस्करण में वही चाल दो प्रविष्टियों के रूप में दिखी, Replace Data Value with Object और Replace Type Code with Class; दूसरे संस्करण ने उन्हें इस नाम के तहत मिला दिया।

## प्रेरणा

एक project की शुरुआत में, एक primitive अक्सर ईमानदार विकल्प है। एक support ticket की एक priority है, और priority एक string है: `"low"`, `"normal"`, `"high"`, `"urgent"`। एक ग्राहक का एक phone number है, और phone number एक string है। कोई इतनी सरल चीज़ के लिए एक class नहीं चाहता।

फिर कोड बढ़ता है। किसी को tickets को priority द्वारा sort करने की ज़रूरत है, इसलिए एक helper दिखता है जो strings को संख्याओं में map करता है। किसी और को “क्या यह कम से कम high है?” की ज़रूरत है, और escalation module में एक दूसरी, थोड़ी अलग mapping लिखता है। reporting page priorities को एक बड़े अक्षर के साथ दिखाता है, email template उन्हें uppercase में दिखाता है, और API एक endpoint में अज्ञात मानों को अस्वीकार करता है लेकिन दूसरे में नहीं। priorities के बारे में तर्क का हर टुकड़ा उसके बगल में रहता है जिसे इसकी ज़रूरत थी, और इसमें से कोई भी priority के साथ नहीं रहता।

Fowler का यही मतलब है जब वे कहते हैं कि सरल मान शायद ही कभी सरल रहते हैं। data एक primitive के रूप में शुरू होता है क्योंकि इसे बस इतना ही होना है। समय के साथ यह व्यवहार को आकर्षित करता है, और वह व्यवहार बिखर जाता है, क्योंकि एक string के पास इसे रखने के लिए कहीं नहीं है। लक्षण परिचित हैं:

- वही validation या parsing कई स्थानों पर दिखती है, हर एक थोड़ा अलग ([डुप्लिकेट कोड](../डुप्लिकेट-कोड/))।
- functions एक पंक्ति में तीन strings लेते हैं, और कुछ भी एक caller को उन्हें ग़लत क्रम में पास करने से नहीं रोकता।
- मान पर तुलनाएँ magic numbers या lookup tables का उपयोग करती हैं जो वहाँ से दूर परिभाषित हैं जहाँ मान बनाया जाता है।
- मान की formatting में एक bug सुधार के लिए कई files छूनी पड़ती हैं ([शॉटगन सर्जरी](../शॉटगन-सर्जरी/))।

primitive को एक class में लपेटना व्यवहार को एक घर देता है। एक बार class मौजूद हो, आप नए व्यवहार को नोटिस करते हैं जो वहाँ होना चाहिए, और इसे अंदर ले जाना सस्ता है। Fowler इसे toolkit में सबसे मूल्यवान refactorings में से एक के रूप में वर्णित करते हैं ठीक इसलिए क्योंकि लाभ चक्रवृद्धि होता है: class का पहला संस्करण केवल मान और एक `toString` रख सकता है, लेकिन यह अगले नियम के लिए स्पष्ट स्थान बन जाता है।

एक दूसरा, शांत लाभ है: type सिस्टम आपके लिए काम करना शुरू करता है। TypeScript में, एक `string` parameter कोई भी string स्वीकार करता है। एक `Priority` parameter केवल एक priority स्वीकार करता है, इसलिए एक call जो एक priority की अपेक्षा पर एक customer ID पास करती है compile होना बंद हो जाती है। यह वही लक्ष्य है जिसका एक [ब्रांडेड टाइप](../ब्रांडेड-टाइप/) कम runtime मशीनरी के साथ पीछा करता है; यह refactoring मान को पहचान के साथ-साथ व्यवहार देकर आगे जाती है।

## प्रक्रिया

1. **field को encapsulate करें अगर यह पहले से नहीं है।** [वेरिएबल एनकैप्सुलेट करें](../वेरिएबल-एनकैप्सुलेट-करें/) लागू करें ताकि primitive के सभी reads और writes accessors के ज़रिए जाएँ। यह आपको प्रतिनिधित्व बदलने के लिए एक स्थान देता है।
2. **data के लिए एक सरल value class बनाएँ।** इसका constructor मौजूदा primitive लेता है और इसे संग्रहीत करता है। इसे एक getter दें जो primitive return करता है। constructor में validate करें अगर domain के नियम हैं, लेकिन पहले स्वीकृत मानों को आज जैसा ही रखें ताकि कुछ न टूटे।
3. **static जाँचें चलाएँ।** TypeScript में, `strict` सक्षम के साथ compile करें।
4. **setter को नई class का एक instance बनाने के लिए बदलें** और उसे field में संग्रहीत करें, फिर field का घोषित type बदलें।
5. **getter को primitive return करने के लिए बदलें** नए object को खोलकर (`this._priority.value`)। callers अभी भी primitive देखते हैं, इसलिए class के बाहर अभी कुछ नहीं बदलता।
6. **परीक्षण करें।**
7. **accessors का नाम बदलने पर विचार करें** [फ़ंक्शन डिक्लेरेशन बदलें](../फ़ंक्शन-डिक्लेरेशन-बदलें/) के साथ ताकि पुराना getter स्पष्ट रूप से primitive वाला हो (`priorityString`) और एक नया getter object return करे।
8. **व्यवहार को एक बार में एक टुकड़ा नई class में ले जाएँ।** हर तुलना, formatting function, या validation नियम जो callers ने primitive पर किया एक class पर एक method बन जाता है। [फ़ंक्शन स्थानांतरित करें](../फ़ंक्शन-स्थानांतरित-करें/) का उपयोग करें और हर चाल के बाद परीक्षण चलाएँ।
9. **तय करें कि class एक मान है या एक संदर्भ।** लगभग हमेशा इसे अपनी सामग्री पर आधारित समानता के साथ एक अपरिवर्तनीय मान होना चाहिए; [रेफ़रेंस को वैल्यू में बदलें](../रेफ़रेंस-को-वैल्यू-में-बदलें/) देखें। अगर कई objects को एक instance साझा और update करना होगा, तो आप इसके बजाय [वैल्यू को रेफ़रेंस में बदलें](../वैल्यू-को-रेफ़रेंस-में-बदलें/) चाहते हैं।

चरण 4 और 5 वह तरकीब है जो इसे एक बड़े codebase में सुरक्षित रखती है: class पहले आंतरिक रूप से दिखती है, और callers धीरे-धीरे आगे बढ़ते हैं। आपको कभी एक big-bang बदलाव की ज़रूरत नहीं है।

## उदाहरण

एक helpdesk application ticket priority को एक string के रूप में संग्रहीत करता है। यहाँ refactoring से पहले का कोड है, string की व्याख्या करने वाले दो स्थानों सहित।

```typescript
// tickets.ts
export class Ticket {
  constructor(
    readonly id: string,
    readonly subject: string,
    private _priority: string,
  ) {}

  get priority(): string {
    return this._priority;
  }

  set priority(value: string) {
    this._priority = value;
  }
}

// escalation.ts
const RANK: Record<string, number> = { low: 0, normal: 1, high: 2, urgent: 3 };

export function needsPager(ticket: Ticket): boolean {
  return (RANK[ticket.priority] ?? 0) >= 2;
}

// queue.ts
export function sortForAgents(tickets: Ticket[]): Ticket[] {
  const order = ["urgent", "high", "normal", "low"];
  return [...tickets].sort(
    (a, b) => order.indexOf(a.priority) - order.indexOf(b.priority),
  );
}
```

उन्हीं चार मानों की दो अलग rankings हैं, और `"hgih"` जैसी एक अज्ञात string को एक स्थान पर चुपचाप low के रूप में rank किया जाता है और दूसरे में पहले sort किया जाता है (`indexOf` -1 return करता है)। कुछ भी input को validate नहीं करता।

**चरण 1 और 2: value class बनाएँ।** यह string रखती है, इसे validate करती है, और अपरिवर्तनीय है।

```typescript
// priority.ts
const LEVELS = ["low", "normal", "high", "urgent"] as const;
export type PriorityName = (typeof LEVELS)[number];

export class Priority {
  readonly #index: number;

  constructor(value: string) {
    const index = LEVELS.indexOf(value as PriorityName);
    if (index < 0) {
      throw new RangeError(`Unknown priority: "${value}"`);
    }
    this.#index = index;
  }

  get value(): PriorityName {
    return LEVELS[this.#index];
  }

  toString(): string {
    return this.value;
  }
}
```

**चरण 4 और 5: Ticket के अंदर class का उपयोग करें, बाहर को वैसा ही रखें।** getter अभी भी एक string return करता है, इसलिए `escalation.ts` और `queue.ts` पहले की तरह compile और व्यवहार करते हैं, सिवाय इसके कि अमान्य priorities अब द्वार पर अस्वीकार होती हैं।

```typescript
export class Ticket {
  #priority: Priority;

  constructor(
    readonly id: string,
    readonly subject: string,
    priority: string,
  ) {
    this.#priority = new Priority(priority);
  }

  get priorityString(): string {
    return this.#priority.value;
  }

  get priority(): Priority {
    return this.#priority;
  }

  set priority(value: Priority) {
    this.#priority = value;
  }
}
```

यहाँ चरण 7 पहले ही हो चुका है: `priorityString` पुराना string view है और `priority` अब object return करता है। एक वास्तविक codebase में आप पहले नाम बदलेंगे, अपने editor के rename tool के साथ string getter के callers को update करेंगे, फिर object getter जोड़ेंगे।

**चरण 8: व्यवहार अंदर ले जाएँ।** ranking तर्क जो दो modules में रहता था `Priority` पर methods बन जाता है। क्योंकि `LEVELS` क्रमित है, index ही rank है।

```typescript
export class Priority {
  // ...constructor, value, and toString as before

  static readonly URGENT = new Priority("urgent");
  static readonly HIGH = new Priority("high");

  equals(other: Priority): boolean {
    return this.#index === other.#index;
  }

  higherThan(other: Priority): boolean {
    return this.#index > other.#index;
  }

  atLeast(other: Priority): boolean {
    return this.#index >= other.#index;
  }

  static compareDescending(a: Priority, b: Priority): number {
    return b.#index - a.#index;
  }
}
```

**बाद में।** callers अब उन business नियमों की तरह पढ़ते हैं जिन्हें वे लागू करते हैं, और एक ranking है।

```typescript
// escalation.ts
export function needsPager(ticket: Ticket): boolean {
  return ticket.priority.atLeast(Priority.HIGH);
}

// queue.ts
export function sortForAgents(tickets: Ticket[]): Ticket[] {
  return [...tickets].sort((a, b) =>
    Priority.compareDescending(a.priority, b.priority),
  );
}

// usage
const tickets = [
  new Ticket("T-101", "Password reset", "low"),
  new Ticket("T-102", "Checkout returns 500", "urgent"),
  new Ticket("T-103", "Invoice PDF misaligned", "normal"),
];

for (const t of sortForAgents(tickets)) {
  console.log(t.id, t.priority.toString(), needsPager(t));
}
// T-102 urgent true
// T-103 normal false
// T-101 low false

new Ticket("T-104", "Typo", "hgih"); // throws RangeError: Unknown priority: "hgih"
```

ध्यान दें कि class को किसकी ज़रूरत नहीं थी: कोई framework नहीं, कोई inheritance नहीं, कोई setters नहीं। यह कोड की कुछ पंक्तियाँ हैं जो एक मुक्त-तैरती string को नियमों वाली एक अवधारणा में बदलती हैं। अगली आवश्यकता, मान लें “एक घंटे से पुराने urgent tickets on-call lead को page करते हैं”, के पहले आधे के लिए एक स्पष्ट स्थान है।

JavaScript समानता पर एक नोट: `"high"` से बनाए गए दो `Priority` instances अलग objects हैं, इसलिए `===` संदर्भों की तुलना करता है और `false` return करता है। यही कारण है कि class में एक `equals` method है, और क्यों कोड जो पहले `===` के साथ strings की तुलना करता था उसे चरण 8 के भाग के रूप में update करना होगा। अगर आप चाहते हैं कि `===` काम करता रहे, तो प्रति स्तर एक instance cache करें (एक छोटा [फ़्लाईवेट](../फ़्लाईवेट/)) और constructor को एक `Priority.of(name)` factory के पीछे private बनाएँ।

## कब उपयोग करें

- **जब एक मान के लिए वही पार्सिंग, वैलिडेशन, या फ़ॉर्मेटिंग एक से अधिक स्थानों पर दिखती है।** क्लास उस तर्क को एक अकेला घर देती है और दोहराव हटाती है।
- **जब एक प्रिमिटिव के नियम हैं जिन्हें टाइप व्यक्त नहीं करता।** एक ईमेल पता कोई भी स्ट्रिंग नहीं है, एक प्रतिशत कोई भी संख्या नहीं है, एक मात्रा ऋणात्मक नहीं हो सकती। नियम लागू करने वाला एक कंस्ट्रक्टर निर्माण के बाद अमान्य स्थितियों को अप्रदर्शनीय बनाता है।
- **जब एक ही प्रिमिटिव टाइप के कई मान एक साथ यात्रा करते हैं और बदलने में आसान हैं।** `(customerId: string, orderId: string, sku: string)` लेने वाले फ़ंक्शन होने की प्रतीक्षा में एक दुर्घटना हैं। अलग क्लास (या कम से कम अलग टाइप) कंपाइलर से बदले गए आर्गुमेंट पकड़वाते हैं।
- **जब एक संख्या एक इकाई ले जाती है।** मुद्रा के साथ राशियाँ, अवधियाँ, दूरियाँ, और वज़न सभी ऑब्जेक्ट में होने चाहिए ताकि आप मीटर में फ़ीट न जोड़ सकें। फ़ाउलर के [मनी](../मनी/) और क्वांटिटी पैटर्न क्लासिक उदाहरण हैं।
- **जब एक टाइप कोड कुछ स्थानों पर व्यवहार चलाता है।** कोड को एक क्लास में लपेटना पहला कदम है; अगर व्यवहार `switch` कथनों में बढ़ता है, तो [टाइप कोड को सबक्लास से बदलें](../टाइप-कोड-को-सबक्लास-से-बदलें/) या [कंडीशनल को पॉलीमॉर्फ़िज़्म से बदलें](../कंडीशनल-को-पॉलीमॉर्फ़िज़्म-से-बदलें/) के साथ जारी रखें।

## कब उपयोग न करें

- **जब मान का वास्तव में कोई व्यवहार और कोई नियम नहीं है।** एक order पर एक मुक्त-text नोट एक string है। इसे लपेटना बिना कुछ दिखाए एक class और एक रूपांतरण जोड़ता है, जो [अनुमानित सामान्यता](../अनुमानित-सामान्यता/) की ओर बहता है।
- **जब एक type alias या union पर्याप्त है।** अगर आपको केवल एक string को एक निश्चित set तक सीमित करने की ज़रूरत है और इसके आसपास का तर्क तुच्छ है, तो `type PriorityName = "low" | "normal" | "high" | "urgent"` शून्य runtime लागत के साथ compile-time सुरक्षा देता है। एक class तक पहुँचें जब व्यवहार दिखे।
- **serialization सीमाओं पर।** JSON, database पंक्तियाँ, और message payloads primitives ले जाते हैं। जब data आपके domain कोड में प्रवेश करता है तो object में बदलें और जब यह निकलता है तो वापस, हर DTO के ज़रिए value classes को धकेलने की कोशिश करने के बजाय। [डेटा ट्रांसफ़र ऑब्जेक्ट](../डेटा-ट्रांसफ़र-ऑब्जेक्ट/) देखें।
- **बड़े arrays पर बहुत hot loops में।** लाखों छोटे objects JavaScript engines में allocation और garbage collection समय की लागत लेते हैं। संख्यात्मक kernel में typed arrays या primitives रखें और इसके किनारों पर मानों को लपेटें। तय करने से पहले मापें।
- **जब टीम callers को update नहीं कर सकती।** अगर primitive एक प्रकाशित library API का भाग है, तो इसका type बदलना एक तोड़ने वाला बदलाव है। object को आंतरिक रूप से प्रस्तुत करें और एक major version तक सीमा पर primitive रखें।

## उलटी रीफ़ैक्टरिंग

Fowler की catalog में कोई नामित उलटा नहीं है। जब एक wrapper class आख़िरकार कोई व्यवहार नहीं रखती निकलती है, तो [क्लास इनलाइन करें](../क्लास-इनलाइन-करें/) इसे वापस इसके स्वामी में मोड़ता है, और field एक primitive पर लौट आता है। यह व्यवहार में दुर्लभ है; value classes व्यवहार खोने के बजाय उसे आकर्षित करने की प्रवृत्ति रखती हैं।

## संबंधित पैटर्न

- [प्रिमिटिव ऑब्सेशन](../प्रिमिटिव-ऑब्सेशन/): वह code smell जिसका यह refactoring इलाज करती है।
- [वैल्यू ऑब्जेक्ट](../वैल्यू-ऑब्जेक्ट/): वह design pattern जो नई class आमतौर पर बनती है, अपरिवर्तनीय और मान द्वारा तुलना की गई।
- [रेफ़रेंस को वैल्यू में बदलें](../रेफ़रेंस-को-वैल्यू-में-बदलें/): अनुवर्ती जो नई class को मान समानता के साथ अपरिवर्तनीय बनाता है।
- [वैल्यू को रेफ़रेंस में बदलें](../वैल्यू-को-रेफ़रेंस-में-बदलें/): उलटा विकल्प, जब एक साझा, update योग्य instance आवश्यक है।
- [टाइप कोड को सबक्लास से बदलें](../टाइप-कोड-को-सबक्लास-से-बदलें/): अगला कदम जब एक लपेटा type code अलग व्यवहार चुनना शुरू करता है।
- [पैरामीटर ऑब्जेक्ट लाएँ](../पैरामीटर-ऑब्जेक्ट-लाएँ/): कई primitives के लिए भाई-बहन refactoring जो हमेशा एक साथ यात्रा करते हैं ([डेटा क्लम्प्स](../डेटा-क्लम्प्स/))।
- [ब्रांडेड टाइप](../ब्रांडेड-टाइप/): TypeScript में एक केवल-compile-time विकल्प जो मानों को लपेटे बिना उन्हें अलग करता है।
- [मनी](../मनी/): सबसे प्रसिद्ध विशिष्ट अनुप्रयोग, अपनी currency के साथ जोड़ी गई एक राशि।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018। अध्याय 7, “Encapsulation”, Replace Primitive with Object प्रस्तुत करता है। <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, “Replace Primitive with Object”, Refactoring catalog, refactoring.com। <https://refactoring.com/catalog/replacePrimitiveWithObject.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, पहला संस्करण (Kent Beck, John Brant, William Opdyke, और Don Roberts के साथ), Addison-Wesley, 1999। मूल Replace Data Value with Object और Replace Type Code with Class प्रविष्टियाँ।
- Martin Fowler, “ValueObject”, martinfowler.com। मान द्वारा तुलना किए गए छोटे अपरिवर्तनीय objects रखने लायक क्यों हैं। <https://martinfowler.com/bliki/ValueObject.html>
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003। अध्याय 5 Value Objects को domain model के एक निर्माण खंड के रूप में प्रस्तुत करता है।
- Martin Fowler, *Analysis Patterns: Reusable Object Models*, Addison-Wesley, 1996। Quantity और Range patterns इकाइयों के साथ संख्याओं को लपेटने के प्रारंभिक, विस्तृत तर्क हैं।
- Ward Cunningham, “The CHECKS Pattern Language of Information Integrity”, *Pattern Languages of Program Design* में, Addison-Wesley, 1995। Whole Value प्रस्तुत करता है, यह विचार कि domain मात्राएँ अपने types की हक़दार हैं।
- William C. Wake, *Refactoring Workbook*, Addison-Wesley, 2003। Primitive Obsession और इसका इलाज करने वाली refactorings पर अभ्यास।
- Wikipedia, “Value object”। <https://en.wikipedia.org/wiki/Value_object>
