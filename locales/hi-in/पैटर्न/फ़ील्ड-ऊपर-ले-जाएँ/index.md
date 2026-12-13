---
title: फ़ील्ड ऊपर ले जाएँ
slug: फ़ील्ड-ऊपर-ले-जाएँ
category: refactorings
kind: refactoring
summary: एक field को जिसे दो या अधिक subclasses एक ही उद्देश्य के लिए अलग-अलग घोषित करती हैं उनकी साझा superclass में ले जाएँ, और इसे वहाँ एक बार घोषित करें।
aliases:
  - फ़ील्ड को ऊपर खींचें
  - Pull Up Field
tags:
  - refactoring
  - inheritance
  - duplication
  - object-oriented
related:
  - फ़ील्ड-नीचे-ले-जाएँ
  - मेथड-ऊपर-ले-जाएँ
  - कंस्ट्रक्टर-बॉडी-ऊपर-ले-जाएँ
  - सुपरक्लास-निकालें
  - डुप्लिकेट-कोड
  - फ़ील्ड-का-नाम-बदलें
  - डेटा-क्लम्प्स
---
# फ़ील्ड ऊपर ले जाएँ

## सारांश

Pull Up Field एक [field](https://en.wikipedia.org/wiki/Field_(computer_science)) लेता है जिसे कई subclasses अलग-अलग घोषित करती हैं, अक्सर अलग नामों के अंतर्गत, और इसे superclass में ले जाता है ताकि यह एक बार घोषित हो। यह दोहराई गई data घोषणाओं को हटाता है, और यह आमतौर पर वह पहला कदम है जो [मेथड ऊपर ले जाएँ](../मेथड-ऊपर-ले-जाएँ/) को संभव बनाता है, क्योंकि एक method एक ऐसी superclass में नहीं जा सकता जिसमें वह data नहीं है जिसे यह पढ़ता है।

## प्रेरणा

subclasses अक्सर स्वतंत्र रूप से विकसित की जाती हैं, या एक superclass [सुपरक्लास निकालें](../सुपरक्लास-निकालें/) के साथ देर से प्रस्तुत की जाती है, इसके बच्चों के मौजूद होने के बहुत बाद। किसी भी तरह, आप sibling classes के साथ समाप्त होते हैं जो अपनी स्वयं की घोषणाओं के अंतर्गत जानकारी का एक ही टुकड़ा रखती हैं: एक में `durationMinutes`, दूसरे में `lengthMins`, तीसरे में `duration`। हर subclass फिर उस मान को validate, format, और उसके साथ गणना करने के लिए अपना कोड विकसित करती है।

Fowler विश्लेषण को यह देखने के रूप में वर्णित करते हैं कि fields का उपयोग कैसे होता है। अगर उनका उपयोग समान तरीकों से होता है, तो वे शायद एक ही अवधारणा हैं, और आप उन्हें ऊपर खींच सकते हैं। ऐसा करने के दो लाभ हैं:

- **यह दोहराई गई घोषणाओं को हटाता है।** दोहराया गया data दोहराए गए तर्क से कम ख़तरनाक है, लेकिन यह अभी भी subclasses को असहमत होने देता है, उदाहरण के लिए एक मिनट संग्रहीत करता है और दूसरा सेकंड, या एक field को वैकल्पिक बनाता है और दूसरा नहीं।
- **यह व्यवहार को ले जाना सक्षम करता है।** एक बार field superclass में रहता है, subclasses में वे methods जो इसका उपयोग करते हैं [मेथड ऊपर ले जाएँ](../मेथड-ऊपर-ले-जाएँ/) के लिए उम्मीदवार बन जाते हैं। यह बड़ा लाभ है। Pull Up Field शायद ही कभी अपने लिए किया जाता है।

दिलचस्प काम पहले भाग में है: यह तय करना कि दो अलग नाम वाले fields एक ही चीज़ हैं। नाम झूठ बोलते हैं, और अकेले types पर्याप्त नहीं हैं। `limit` नामक दो `number` fields एक class में एक credit सीमा और दूसरे में एक rate सीमा हो सकते हैं। उस कोड को पढ़ें जो उनका उपयोग करता है। इकाइयाँ, सीमाएँ, डिफ़ॉल्ट, nullability, और कौन उन्हें set करता है जाँचें। अगर उपयोग सहमत हैं, तो उन्हें एक ही नाम देने के लिए [फ़ील्ड का नाम बदलें](../फ़ील्ड-का-नाम-बदलें/) का उपयोग करें, और फिर ऊपर खींचना यांत्रिक है।

TypeScript में एक अतिरिक्त पेच है। fields को कई तरीकों से घोषित किया जा सकता है: एक initializer के साथ या बिना एक class field के रूप में, एक constructor parameter property (`constructor(readonly id: string)`) के रूप में, या “यह मौजूद है लेकिन कुछ emit न करें” कहने के लिए `declare` के साथ। आधुनिक `useDefineForClassFields` semantics के अंतर्गत, जो डिफ़ॉल्ट है जब आप ES2022 या बाद को target करते हैं, एक subclass में एक field घोषणा केवल एक type annotation नहीं है। यह superclass constructor चलने के बाद instance पर एक नई property परिभाषित करती है। इसका मतलब है कि एक बची subclass घोषणा चुपचाप ऊपर खींचे गए मान को `undefined` पर reset कर सकती है। नीचे की प्रक्रिया इसका ध्यान रखती है।

## प्रक्रिया

1. **उम्मीदवार fields के हर उपयोग का निरीक्षण करें** यह सुनिश्चित करने के लिए कि उनका उपयोग एक ही तरीके से होता है: एक ही अर्थ, एक ही इकाइयाँ, एक ही जीवनचक्र। अगर नहीं, तो रुकें; यह एक field नहीं है।
2. **अगर fields के अलग नाम हैं, तो [फ़ील्ड का नाम बदलें](../फ़ील्ड-का-नाम-बदलें/) का उपयोग करें** ताकि वे वह नाम साझा करें जो आप superclass पर चाहते हैं। परीक्षण चलाएँ।
3. **अगर fields के अलग types या वैकल्पिकता है, तो उनका मिलान करें।** वह type चुनें जो सभी subclasses के लिए सही है। ढीले वाले को केवल तभी कसें जब इसके callers पहले से कसे हुए अनुबंध का सम्मान करते हों।
4. **superclass में field बनाएँ।** इसे `protected` बनाएँ अगर subclasses इसका सीधे उपयोग करती हैं लेकिन बाहरी कोड को नहीं करना चाहिए, या `public readonly` अगर यह public आकार का भाग है। superclass में एक `private` field subclasses के लिए अदृश्य है, इसलिए यह यहाँ शायद ही कभी सही है।
5. **तय करें कि field कहाँ initialize होता है।** अगर हर subclass इसे अपने constructor में set करती है, तो सबसे सरल सही चाल इसे एक superclass constructor parameter के रूप में स्वीकार करना और `super(...)` के ज़रिए पास करना है। यह स्वाभाविक रूप से [कंस्ट्रक्टर बॉडी ऊपर ले जाएँ](../कंस्ट्रक्टर-बॉडी-ऊपर-ले-जाएँ/) में ले जाता है।
6. **subclass fields हटाएँ।** घोषणा को पूरी तरह हटाएँ; एक नंगा `fieldName: Type;` पीछे न छोड़ें। TypeScript error 2612 (“Property will overwrite the base property”) की रिपोर्ट करता है जब `useDefineForClassFields` चालू है और एक subclass एक initializer के बिना एक base field को फिर से घोषित करती है, जो अधिकांश बचे हुओं को पकड़ता है।
7. **परीक्षण चलाएँ।**

## उदाहरण

एक clinic scheduling system में व्यक्तिगत और video appointments हैं। दोनों subclasses appointment की लंबाई और clinician को track करती हैं, लेकिन उन्हें अलग लोगों ने लिखा था।

```typescript
abstract class Appointment {
  constructor(
    readonly id: string,
    readonly patientId: string,
    readonly startsAt: Date,
  ) {}
}

class InPersonAppointment extends Appointment {
  readonly durationMinutes: number;
  readonly clinicianId: string;
  readonly roomCode: string;

  constructor(id: string, patientId: string, startsAt: Date, durationMinutes: number, clinicianId: string, roomCode: string) {
    super(id, patientId, startsAt);
    this.durationMinutes = durationMinutes;
    this.clinicianId = clinicianId;
    this.roomCode = roomCode;
  }

  endsAt(): Date {
    return new Date(this.startsAt.getTime() + this.durationMinutes * 60_000);
  }
}

class VideoAppointment extends Appointment {
  readonly lengthMins: number;
  readonly providerId: string;
  readonly meetingUrl: string;

  constructor(id: string, patientId: string, startsAt: Date, lengthMins: number, providerId: string, meetingUrl: string) {
    super(id, patientId, startsAt);
    this.lengthMins = lengthMins;
    this.providerId = providerId;
    this.meetingUrl = meetingUrl;
  }

  finishTime(): Date {
    return new Date(this.startsAt.getTime() + this.lengthMins * 60_000);
  }
}
```

उपयोगों को पढ़ते हुए, `durationMinutes` और `lengthMins` दोनों मिनट हैं, दोनों आवश्यक, और दोनों booking पर एक बार set। `clinicianId` और `providerId` दोनों एक ही staff table से एक ID रखते हैं; scheduling टीम पुष्टि करती है कि “provider” बस एक ही भूमिका के लिए एक अलग शब्द था। `roomCode` और `meetingUrl` वास्तव में भिन्न हैं और जहाँ हैं वहीं रहते हैं।

**चरण 1: नाम बदलें।** `VideoAppointment` में `lengthMins` को `durationMinutes` और `providerId` को `clinicianId` में बदलने के लिए अपने editor की rename refactoring का उपयोग करें, हर caller को update करते हुए। परीक्षण चलाएँ।

**चरण 2: fields को superclass में जोड़ें और उन्हें `super` के ज़रिए initialize करें।**

```typescript
abstract class Appointment {
  constructor(
    readonly id: string,
    readonly patientId: string,
    readonly startsAt: Date,
    readonly durationMinutes: number,
    readonly clinicianId: string,
  ) {}
}
```

**चरण 3: subclass घोषणाएँ हटाएँ और मानों को ऊपर पास करें।**

```typescript
class InPersonAppointment extends Appointment {
  constructor(
    id: string,
    patientId: string,
    startsAt: Date,
    durationMinutes: number,
    clinicianId: string,
    readonly roomCode: string,
  ) {
    super(id, patientId, startsAt, durationMinutes, clinicianId);
  }

  endsAt(): Date {
    return new Date(this.startsAt.getTime() + this.durationMinutes * 60_000);
  }
}

class VideoAppointment extends Appointment {
  constructor(
    id: string,
    patientId: string,
    startsAt: Date,
    durationMinutes: number,
    clinicianId: string,
    readonly meetingUrl: string,
  ) {
    super(id, patientId, startsAt, durationMinutes, clinicianId);
  }

  finishTime(): Date {
    return new Date(this.startsAt.getTime() + this.durationMinutes * 60_000);
  }
}
```

अगर आपने superclass में जोड़ने के बाद एक subclass में `readonly durationMinutes: number;` छोड़ा होता, तो ES2022 class field semantics `super()` के return होने के बाद instance पर एक नई own property परिभाषित करती, `undefined` पर set, और `endsAt()` एक अमान्य तिथि return करता। TypeScript compiler इस मामले को चिह्नित करता है, जो `useDefineForClassFields` और strict mode को चालू रखने का एक अच्छा कारण है।

**चरण 4: लाभ।** superclass में field के साथ, `endsAt` और `finishTime` स्पष्ट रूप से एक ही method हैं। एक का नाम दूसरे से मेल खाने के लिए बदलें और [मेथड ऊपर ले जाएँ](../मेथड-ऊपर-ले-जाएँ/) लागू करें:

```typescript
abstract class Appointment {
  constructor(
    readonly id: string,
    readonly patientId: string,
    readonly startsAt: Date,
    readonly durationMinutes: number,
    readonly clinicianId: string,
  ) {}

  endsAt(): Date {
    return new Date(this.startsAt.getTime() + this.durationMinutes * 60_000);
  }

  overlaps(other: Appointment): boolean {
    return this.clinicianId === other.clinicianId &&
      this.startsAt < other.endsAt() &&
      other.startsAt < this.endsAt();
  }
}

// Usage: double-booking check across both kinds of appointment
const booked: Appointment[] = [
  new InPersonAppointment("a1", "p9", new Date("2026-05-04T09:00:00Z"), 30, "dr-lee", "B-12"),
  new VideoAppointment("a2", "p3", new Date("2026-05-04T09:15:00Z"), 20, "dr-lee", "https://video.example.com/r/77"),
];
const [first, second] = booked;
console.log(first.overlaps(second)); // true
```

`overlaps` method नया है। इसे पहले समझदारी से नहीं लिखा जा सकता था, क्योंकि superclass के पास किसी भी प्रकार के appointment से उसके clinician या उसकी लंबाई के लिए पूछने का कोई तरीका नहीं था। यह सामान्य pattern है: Pull Up Field घरेलू सफ़ाई जैसा दिखता है, और इसका मूल्य उस व्यवहार में दिखता है जिसे यह खोलता है।

## कब उपयोग करें

- **जब सिबलिंग सबक्लासेस एक ही अर्थ वाले फ़ील्ड घोषित करती हैं।** एक ही अवधारणा, एक ही इकाइयाँ, एक ही जीवनचक्र, संभवतः अलग नाम।
- **[मेथड ऊपर ले जाएँ](../मेथड-ऊपर-ले-जाएँ/) की तैयारी के रूप में।** एक मेथड जो एक सबक्लास फ़ील्ड पढ़ता है तब तक ऊपर नहीं जा सकता जब तक फ़ील्ड नहीं जाता।
- **[सुपरक्लास निकालें](../सुपरक्लास-निकालें/) के बाद।** नई सुपरक्लास ख़ाली शुरू होती है; साझा फ़ील्ड्स को ऊपर खींचना वह तरीका है जिससे इसे अपनी स्टेट मिलती है।
- **जब सबक्लासेस एक साझा अवधारणा पर अलग हो रही हैं।** अगर एक सबक्लास एक फ़ील्ड को वैकल्पिक बनाती है और दूसरी नहीं, या एक सेकंड का उपयोग करती है और दूसरी मिनट का, तो ऊपर खींचना एक अकेले निर्णय को मजबूर करता है।
- **जब हायरार्की के बाहर के कोड को पॉलीमॉर्फ़िक रूप से मान की ज़रूरत है।** अगर कॉलर्स इंस्टेंसऑफ़ जाँचों के साथ दो अलग फ़ील्ड नामों के बीच चुनते हैं, तो फ़ील्ड पैरेंट पर होना चाहिए।

## कब उपयोग न करें

- **जब fields केवल एक नाम या type साझा करते हैं।** अलग अनुमत मानों वाली दो `status` strings अलग fields हैं। उन्हें ऊपर खींचना एक असंगत अर्थ वाला एक अकेला field बनाता है। उपयोगों को जाँचें, घोषणाओं को नहीं।
- **जब केवल कुछ subclasses के पास field है।** इसे superclass पर रखना हर subclass को एक ऐसा मान ले जाने के लिए मजबूर करता है जिसका उसके लिए कोई अर्थ नहीं है, आमतौर पर `null` या एक dummy के रूप में। यह बनता हुआ एक [अस्थायी फ़ील्ड](../अस्थायी-फ़ील्ड/) या [अस्वीकृत विरासत](../अस्वीकृत-विरासत/) है। उन subclasses के लिए एक मध्यवर्ती superclass प्रस्तुत करें जो इसे साझा करती हैं, या दोहराव छोड़ दें।
- **जब superclass एक साझा framework या library class है।** यह आपकी नहीं है, और इसमें state जोड़ना हर अन्य उपयोगकर्ता को प्रभावित करता है। अपनी स्वयं की एक मध्यवर्ती class जोड़ें।
- **जब subclasses को मान पर अलग invariants की ज़रूरत है।** अगर व्यक्तिगत appointments 15 से 120 मिनट और video appointments 5 से 60 होने चाहिए, तो एक अकेला field अभी भी ठीक है, लेकिन हर subclass को अपना validation रखना होगा। जब तक नियम समान न हों field के साथ validation को ऊपर न खींचें।
- **जब कई fields हमेशा एक साथ यात्रा करते हैं।** अगर आप एक start, एक end, और एक time zone को अलग-अलग ऊपर खींचने वाले हैं, तो विचार करें कि क्या वे एक [डेटा क्लम्प्स](../डेटा-क्लम्प्स/) smell हैं जो पहले अपने स्वयं के value object के योग्य है।

## उलटी रीफ़ैक्टरिंग

[फ़ील्ड नीचे ले जाएँ](../फ़ील्ड-नीचे-ले-जाएँ/) एक field को superclass से उन subclasses में ले जाता है जो वास्तव में इसका उपयोग करती हैं। इसके लिए हाथ बढ़ाएँ जब एक ऊपर खींचा गया field केवल कुछ subclasses के लिए मायने रखता निकलता है।

## संबंधित पैटर्न

- [फ़ील्ड नीचे ले जाएँ](../फ़ील्ड-नीचे-ले-जाएँ/): उलटा; state को नीचे ले जाएँ जब केवल कुछ subclasses को इसकी ज़रूरत हो।
- [मेथड ऊपर ले जाएँ](../मेथड-ऊपर-ले-जाएँ/): व्यवहार प्रतिरूप, और आमतौर पर वह कारण जिससे आपने पहले स्थान पर field को ऊपर खींचा।
- [कंस्ट्रक्टर बॉडी ऊपर ले जाएँ](../कंस्ट्रक्टर-बॉडी-ऊपर-ले-जाएँ/): जहाँ field का initialization समाप्त होता है एक बार field superclass में है।
- [सुपरक्लास निकालें](../सुपरक्लास-निकालें/): वह superclass बनाता है जिसमें fields खींचे जाते हैं।
- [फ़ील्ड का नाम बदलें](../फ़ील्ड-का-नाम-बदलें/): तैयारी का कदम जो दो अलग नाम वाले fields को एक बनाता है।
- [डुप्लिकेट कोड](../डुप्लिकेट-कोड/): दोहराई गई field घोषणाएँ इसका एक हल्का रूप हैं, और वे दोहराए गए तर्क को आमंत्रित करती हैं।
- [डेटा क्लम्प्स](../डेटा-क्लम्प्स/): जब कई fields एक साथ चलते हैं, तो वे अपना स्वयं का एक object होना चाह सकते हैं।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018। अध्याय 12, “Dealing with Inheritance”। <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, “Pull Up Field”, Refactoring catalog, refactoring.com। <https://refactoring.com/catalog/pullUpField.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, पहला संस्करण (Kent Beck, John Brant, William Opdyke, और Don Roberts के साथ), Addison-Wesley, 1999। मूल Pull Up Field प्रविष्टि।
- William F. Opdyke, *Refactoring Object-Oriented Frameworks*, PhD thesis, University of Illinois at Urbana-Champaign, 1992। व्यवहार को संरक्षित करते हुए एक hierarchy में classes के बीच variables ले जाने का प्रारंभिक विश्लेषण।
- TypeScript दस्तावेज़ीकरण, “useDefineForClassFields” compiler option। <https://www.typescriptlang.org/tsconfig/#useDefineForClassFields>
- TypeScript Handbook, “Classes”, fields, parameter properties, और member दृश्यता को कवर करते हुए। <https://www.typescriptlang.org/docs/handbook/2/classes.html>
- MDN Web Docs, “Public class fields”। <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Classes/Public_class_fields>
- Wikipedia, “Inheritance (object-oriented programming)”। <https://en.wikipedia.org/wiki/Inheritance_(object-oriented_programming)>
