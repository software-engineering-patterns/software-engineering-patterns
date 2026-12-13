---
title: सर्वेंट
slug: सर्वेंट
category: object-oriented-design
kind: pattern
summary: कई असंबंधित क्लासों द्वारा साझा एक ऑपरेशन को एक हेल्पर ऑब्जेक्ट में रखें जो जिन ऑब्जेक्ट की सेवा करता है उन्हें पैरामीटर के रूप में पाता है, ऑपरेशन को हर क्लास में कॉपी करने के बजाय।
aliases:
  - हेल्पर ऑब्जेक्ट
  - Helper object
tags:
  - behavioral
  - reuse
  - interfaces
related:
  - स्ट्रैटेजी
  - विज़िटर
  - डेलिगेशन
  - डोमेन-सर्विस
  - मिक्सिन
  - कमांड
  - गॉड-ऑब्जेक्ट
---
# सर्वेंट

## सारांश

एक सर्वेंट एक ऐसा ऑब्जेक्ट है जो क्लासों के पूरे समूह को व्यवहार का एक सुसंगत टुकड़ा देता है। सेवा पाने वाली क्लासें एक छोटा इंटरफ़ेस लागू करती हैं जो केवल वही उजागर करता है जो सर्वेंट को चाहिए, और सर्वेंट के मेथड एक सेवा पाने वाले ऑब्जेक्ट को पैरामीटर के रूप में लेते हैं और उस पर कार्य करते हैं। व्यवहार एक बार लिखा जाता है, सेवा पाने वाली क्लासें अपने काम पर केंद्रित रहती हैं, और नई क्लासें इंटरफ़ेस लागू करके समूह में शामिल होती हैं।

## अन्य नाम

हेल्पर ऑब्जेक्ट (Helper object)। वितरित सिस्टम में इस नाम के साथ सावधान रहें: CORBA (Common Object Request Broker Architecture) और उसके उत्तराधिकारियों में, एक “servant” वह प्रोग्रामिंग-भाषा ऑब्जेक्ट है जो एक रिमोट ऑब्जेक्ट का इंटरफ़ेस लागू करता है, जो एक असंबंधित विचार है।

## उद्देश्य

क्लासों के एक समूह के लिए साझा कार्यक्षमता को एक जगह परिभाषित करना, उसे हर क्लास में रखे बिना और उन क्लासों को एक साझा इनहेरिटेंस पदानुक्रम में मजबूर किए बिना।

## समस्या

एक फ़ील्ड-सर्विस कंपनी के शेड्यूलिंग मॉड्यूल में कैलेंडर पर तीन प्रकार की चीज़ें हैं: ग्राहक अपॉइंटमेंट, पुर्ज़ों के लिए डिलीवरी स्लॉट, और आंतरिक सिस्टम के लिए रखरखाव खिड़कियाँ। वे अलग टीमों से आती हैं और एक शुरुआत और एक अंत होने के अलावा उनमें बहुत कम समानता है। हर क्लास के अपने फ़ील्ड (ग्राहक का नाम, पता, प्रभावित सिस्टम) और अपने नियम हैं।

तीनों को वही मुट्ठी भर ऑपरेशन चाहिए: कुछ मिनट खिसकाना, अवधि बनाए रखते हुए एक नई शुरुआत पर ले जाना, और जब एक योजनाकार उन्हें सप्ताहांत पर या बंद होने के समय के बाद रखता है तो उन्हें व्यावसायिक घंटों में खिसकाना। पहली टीम ने `Appointment` पर `postpone` लिखा। दूसरी टीम ने इसे `DeliverySlot` में कॉपी किया और रास्ते में एक डेलाइट-सेविंग बग ठीक किया। तीसरी टीम ने मूल को, बिना सुधार के, `MaintenanceWindow` में कॉपी किया। अब व्यावसायिक घंटे 9:00 से 8:00 में बदलते हैं, और किसी को तीन थोड़ी अलग कॉपियाँ खोजकर संपादित करनी पड़ती हैं।

स्पष्ट विकल्प, एक साझा `CalendarItem` बेस क्लास, भी नहीं बैठता। `DeliverySlot` पहले से एक लॉजिस्टिक्स बेस क्लास को विस्तारित करता है, `MaintenanceWindow` एक लाइब्रेरी से आता है, और चार मेथड साझा करने के लिए सब कुछ एक पदानुक्रम में मजबूर करना तीन टीमों के मॉडल को आपस में बाँध देगा।

## संदर्भ और प्रभावी कारक

- **साझा व्यवहार, असंबंधित क्लासें।** ऑपरेशन उन क्लासों में समान है जिनकी कोई स्वाभाविक साझा सुपरक्लास नहीं।
- **एकल इनहेरिटेंस।** TypeScript, Java और C# एक बेस क्लास की अनुमति देते हैं, और वह अक्सर पहले से ली जा चुकी होती है।
- **व्यवहार की अपनी निर्भरताएँ हैं।** व्यावसायिक घंटों में खिसकाने के लिए एक कैलेंडर और टाइम ज़ोन नियम चाहिए जिनके बारे में सेवा पाने वाली क्लासों को जानना नहीं पड़ना चाहिए।
- **सेवा पाने वाली क्लासें छोटी रहनी चाहिए।** हर क्लास में वही चार मेथड जोड़ना हर एक को बड़ा और पढ़ने में कठिन बनाता है, और टेस्ट दोहराता है।
- **अनुबंध संकीर्ण होना चाहिए।** साझा लॉजिक को केवल एक शुरुआत और एक अंत चाहिए। अधिक उजागर करना लॉजिक को उन जगहों में बढ़ने का निमंत्रण देता है जहाँ उसका स्थान नहीं।
- **खोज-योग्यता मायने रखती है।** अगर व्यवहार क्लास के बाहर रहता है, तो पाठकों को पता होना चाहिए कि उसे कहाँ खोजना है।

## समाधान

उस न्यूनतम डेटा और ऑपरेशन की पहचान करें जो साझा व्यवहार को चाहिए और उन्हें एक इंटरफ़ेस के रूप में व्यक्त करें (यहाँ `getWindow` और `setWindow` के साथ `Schedulable`)। हर सेवा पाने वाली क्लास उस इंटरफ़ेस को लागू करती है। एक सर्वेंट क्लास लिखें जिसके मेथड एक `Schedulable` पैरामीटर लेते हैं और पूरी तरह इंटरफ़ेस के संदर्भ में व्यवहार लागू करते हैं।

इसका उपयोग करने के दो तरीके हैं:

1. **क्लाइंट सर्वेंट को सीधे कॉल करता है**, सेवा पाने वाले ऑब्जेक्ट को पास करते हुए: `scheduler.snapToBusinessHours(slot)`। सेवा पाने वाला ऑब्जेक्ट निष्क्रिय है।
2. **सेवा पाने वाला ऑब्जेक्ट सर्वेंट से माँगता है**, स्वयं को पास करते हुए: `appointment.postpone(30, scheduler)` आंतरिक रूप से `scheduler.shiftBy(this, 30)` कॉल करता है। क्लाइंट डोमेन ऑब्जेक्ट पर एक परिचित मेथड रखते हैं, और लॉजिक फिर भी एक जगह रहता है।

प्रतिभागी:

- **सर्वेंट** (`SchedulingServant`): साझा व्यवहार लागू करता है; उसे ज़रूरी कोई भी कॉन्फ़िगरेशन रखता है, जैसे व्यावसायिक घंटे।
- **सेवित इंटरफ़ेस** (`Schedulable`): घोषित करता है कि सर्वेंट को उन ऑब्जेक्ट से क्या चाहिए जिनकी वह सेवा करता है।
- **सेवित क्लासें** (`Appointment`, `DeliverySlot`, `MaintenanceWindow`): इंटरफ़ेस लागू करती हैं और अन्यथा अपना काम करती हैं।
- **क्लाइंट**: तय करता है कि व्यवहार कब चलता है, या तो सर्वेंट के ज़रिए या एक सेवा पाने वाले ऑब्जेक्ट के ज़रिए।

यह [स्ट्रैटेजी](../स्ट्रैटेजी/) से कैसे अलग है? एक स्ट्रैटेजी कई अदला-बदली योग्य एल्गोरिद्म में से एक है जिसे एक अकेला कॉन्टेक्स्ट डेलिगेट करता है। एक सर्वेंट आमतौर पर कई अलग क्लासों की सेवा करने वाला एक कार्यान्वयन है; बदलाव इसमें है कि किसकी सेवा होती है, इसमें नहीं कि काम कैसे होता है। एक सर्वेंट भी बदला जा सकता है, लेकिन वह उसका उद्देश्य नहीं।

## संरचना

```mermaid
classDiagram
    class Schedulable {
        <<interface>>
        +id string
        +getWindow() TimeWindow
        +setWindow(window) void
    }
    class SchedulingServant {
        -hours: BusinessHours
        +shiftBy(item, minutes) void
        +moveTo(item, start) void
        +snapToBusinessHours(item) void
        +overlaps(a, b) boolean
    }
    class Appointment
    class DeliverySlot
    class MaintenanceWindow
    class Planner
    Schedulable <|.. Appointment
    Schedulable <|.. DeliverySlot
    Schedulable <|.. MaintenanceWindow
    SchedulingServant ..> Schedulable : operates on
    Planner --> SchedulingServant : calls
    Appointment ..> SchedulingServant : may delegate to
```

सर्वेंट केवल इंटरफ़ेस पर निर्भर है। तीनों सेवा पाने वाली क्लासें किसी नई चीज़ पर निर्भर नहीं हैं, सिवाय, दूसरी उपयोग शैली में, स्वयं सर्वेंट के। योजनाकार (क्लाइंट) कैलेंडर आइटम के किसी भी मिश्रण पर काम करने के लिए सर्वेंट का उपयोग करता है। एक चौथे प्रकार का आइटम जोड़ने का मतलब है दो मेथड लागू करना, एल्गोरिद्म के एक परिवार को कॉपी करना नहीं।

## उदाहरण

```typescript
interface TimeWindow { readonly start: Date; readonly end: Date }

interface Schedulable {
  readonly id: string;
  getWindow(): TimeWindow;
  setWindow(window: TimeWindow): void;
}

class Appointment implements Schedulable {
  #window: TimeWindow;
  constructor(readonly id: string, readonly customerName: string, window: TimeWindow) {
    this.#window = window;
  }
  getWindow(): TimeWindow { return this.#window; }
  setWindow(window: TimeWindow): void { this.#window = window; }

  // Usage style 2: the served object delegates to the servant.
  postpone(minutes: number, servant: SchedulingServant): void {
    servant.shiftBy(this, minutes);
  }
}

class DeliverySlot implements Schedulable {
  #window: TimeWindow;
  constructor(readonly id: string, readonly address: string, window: TimeWindow) {
    this.#window = window;
  }
  getWindow(): TimeWindow { return this.#window; }
  setWindow(window: TimeWindow): void { this.#window = window; }
}

class MaintenanceWindow implements Schedulable {
  #window: TimeWindow;
  constructor(readonly id: string, readonly system: string, window: TimeWindow) {
    this.#window = window;
  }
  getWindow(): TimeWindow { return this.#window; }
  setWindow(window: TimeWindow): void { this.#window = window; }
}
```

सर्वेंट बिज़नेस नियम और उन्हें ज़रूरी कॉन्फ़िगरेशन रखता है। यह कभी नहीं पूछता कि उसे कौन-सी कंक्रीट क्लास दी गई है:

```typescript
interface BusinessHours {
  openHour: number;  // UTC hour, inclusive
  closeHour: number; // UTC hour, exclusive
  closedWeekdays: readonly number[]; // 0 = Sunday
}

const MINUTE = 60_000;

class SchedulingServant {
  constructor(private readonly hours: BusinessHours) {}

  shiftBy(item: Schedulable, minutes: number): void {
    const { start, end } = item.getWindow();
    item.setWindow({
      start: new Date(start.getTime() + minutes * MINUTE),
      end: new Date(end.getTime() + minutes * MINUTE),
    });
  }

  moveTo(item: Schedulable, newStart: Date): void {
    const { start, end } = item.getWindow();
    const duration = end.getTime() - start.getTime();
    item.setWindow({ start: newStart, end: new Date(newStart.getTime() + duration) });
  }

  snapToBusinessHours(item: Schedulable): void {
    const { start, end } = item.getWindow();
    const duration = end.getTime() - start.getTime();
    const openMs = (this.hours.closeHour - this.hours.openHour) * 60 * MINUTE;
    if (duration > openMs) throw new RangeError(`${item.id} is longer than a business day`);

    let candidate = this.nextOpenInstant(start);
    if (candidate.getTime() + duration > this.closingOf(candidate).getTime()) {
      const nextDay = new Date(Date.UTC(candidate.getUTCFullYear(), candidate.getUTCMonth(), candidate.getUTCDate() + 1));
      candidate = this.nextOpenInstant(nextDay);
    }
    this.moveTo(item, candidate);
  }

  overlaps(a: Schedulable, b: Schedulable): boolean {
    const x = a.getWindow();
    const y = b.getWindow();
    return x.start < y.end && y.start < x.end;
  }

  private closingOf(day: Date): Date {
    return new Date(Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate(), this.hours.closeHour));
  }

  private nextOpenInstant(from: Date): Date {
    let cursor = new Date(from);
    for (let i = 0; i < 14; i++) {
      if (!this.hours.closedWeekdays.includes(cursor.getUTCDay())) {
        const opening = new Date(Date.UTC(cursor.getUTCFullYear(), cursor.getUTCMonth(), cursor.getUTCDate(), this.hours.openHour));
        if (cursor < opening) return opening;
        if (cursor < this.closingOf(cursor)) return cursor;
      }
      cursor = new Date(Date.UTC(cursor.getUTCFullYear(), cursor.getUTCMonth(), cursor.getUTCDate() + 1));
    }
    throw new Error("no business hours in the next two weeks");
  }
}
```

योजनाकार तीनों प्रकार के आइटम पर एक सर्वेंट का उपयोग करता है:

```typescript
const scheduler = new SchedulingServant({ openHour: 8, closeHour: 17, closedWeekdays: [0, 6] });
const at = (iso: string) => new Date(iso);

const visit = new Appointment("apt-311", "R. Okafor", { start: at("2026-12-11T09:00Z"), end: at("2026-12-11T10:00Z") });
const parts = new DeliverySlot("dlv-88", "14 Mill Lane", { start: at("2026-12-12T10:00Z"), end: at("2026-12-12T12:00Z") });
const patch = new MaintenanceWindow("mnt-7", "billing-db", { start: at("2026-12-11T16:00Z"), end: at("2026-12-11T18:00Z") });

// Usage style 1: the client calls the servant.
for (const item of [visit, parts, patch]) scheduler.snapToBusinessHours(item);

// Usage style 2: the served object delegates.
visit.postpone(30, scheduler);

console.log(parts.getWindow().start.toISOString()); // 2026-12-14T08:00:00.000Z (Saturday moved to Monday)
console.log(patch.getWindow().start.toISOString()); // 2026-12-14T08:00:00.000Z (did not fit before Friday's close)
console.log(scheduler.overlaps(parts, patch));       // true: the planner should resolve the clash
```

जब व्यावसायिक घंटे बदलते हैं, तो एक कंस्ट्रक्टर आर्गुमेंट बदलता है। जब डेलाइट-सेविंग या छुट्टी के नियम बदलते हैं, तो एक क्लास बदलती है और एक टेस्ट सूट हर प्रकार के आइटम को कवर करता है।

## कब उपयोग करें

- बिना उपयोगी साझा पूर्वज वाली कई क्लासों को एक ही ऑपरेशन चाहिए, और आप उसे उनके बीच कॉपी कर रहे हैं।
- साझा ऑपरेशन को हर क्लास का केवल एक छोटा, स्थिर हिस्सा चाहिए (एक स्थिति, एक समय खिड़की, एक क़ीमत, एक पता)।
- ऑपरेशन की निर्भरताएँ या कॉन्फ़िगरेशन (कैलेंडर, टैक्स टेबल, एक घड़ी) हैं जिन्हें सेवा पाने वाली क्लासों को नहीं ढोना चाहिए।
- आप डोमेन क्लासों को छोटा और केंद्रित रखना चाहते हैं, क्रॉस-कटिंग अंकगणित एक टेस्ट की गई जगह में।
- इनहेरिटेंस उपलब्ध नहीं या अवांछनीय है क्योंकि क्लासें पहले से कुछ और विस्तारित करती हैं या अलग टीमों की हैं।

## कब उपयोग न करें

- व्यवहार एक क्लास का है और उसके अधिकांश डेटा का उपयोग करता है। उसे उस क्लास पर रखें; उसे बाहर ले जाना [फ़ीचर एनवी](../फ़ीचर-एनवी/) और एक [एनीमिक डोमेन मॉडल](../एनीमिक-डोमेन-मॉडल/) को आमंत्रित करता है।
- आपको एक ही काम के लिए कई अदला-बदली योग्य एल्गोरिद्म चाहिए। वह [स्ट्रैटेजी](../स्ट्रैटेजी/) है।
- ऑपरेशन को हर कंक्रीट क्लास के लिए अलग व्यवहार करना चाहिए। टाइप पर स्विच करने वाला एक सर्वेंट एक कमज़ोर [विज़िटर](../विज़िटर/) बन गया है; इसके बजाय Visitor या पॉलीमॉर्फ़िज़्म का उपयोग करें।
- सर्वेंट को हर सेवा पाने वाली क्लास के private विवरण देखने होंगे। एक चौड़ा सेवित इंटरफ़ेस एनकैप्सुलेशन लीक करता है; सीमा पर फिर से विचार करें।
- भाषा आपको एक हल्का उपकरण देती है, जैसे एक इंटरफ़ेस पर एक सादा फ़ंक्शन, एक [मिक्सिन](../मिक्सिन/), या एक्सटेंशन मेथड, और सर्वेंट की कोई स्टेट नहीं। TypeScript में, `Schedulable` पर फ़ंक्शन का एक मॉड्यूल अक्सर काफ़ी है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| साझा व्यवहार एक बार लिखा और टेस्ट किया जाता है | व्यवहार डेटा से दूर रहता है, इसलिए पाठकों को पता होना चाहिए कि सर्वेंट मौजूद है |
| असंबंधित क्लास पदानुक्रमों में काम करता है | सेवित इंटरफ़ेस तब तक बढ़ सकता है जब तक वह बहुत अधिक उजागर न करे |
| सेवा पाने वाली क्लासें छोटी और केंद्रित रहती हैं | एक प्रक्रियात्मक “यूटिलिटी” क्लास में भटकना आसान है जो सब कुछ जानती है |
| सर्वेंट कॉन्फ़िगरेशन और निर्भरताएँ रख सकता है | डेलिगेट करने वाले सेवा पाने वाले ऑब्जेक्ट को एक सर्वेंट सौंपना पड़ता है, एक पैरामीटर या निर्भरता जोड़ते हुए |
| नई क्लासें एक संकीर्ण इंटरफ़ेस लागू करके शामिल होती हैं | इंटरफ़ेस पर गेटर और सेटर सेवा पाने वाली क्लासों के इनवेरिएंट कमज़ोर कर सकते हैं |

केंद्रीय तनाव पुनः उपयोग और संसक्ति के बीच है। एक सर्वेंट इनहेरिटेंस के बिना दोहराव हटाता है, लेकिन व्यवहार को उन ऑब्जेक्ट से दूर खींचता है जिन्हें वह बदलता है। यह सही सौदा है जब व्यवहार वास्तव में सामान्य हो (समय अंकगणित, ज्यामिति, फ़ॉर्मेटिंग) और इंटरफ़ेस छोटा हो। यह गलत सौदा है जब व्यवहार वास्तव में एक क्लास की ज़िम्मेदारियों का हिस्सा हो, क्योंकि तब सर्वेंट एक [गॉड ऑब्जेक्ट](../गॉड-ऑब्जेक्ट/) में बढ़ जाता है जो निष्क्रिय डेटा धारकों में हेरफेर करता है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **इंटरफ़ेस को सर्वेंट की ज़रूरतों से डिज़ाइन करें।** ठीक-ठीक सूचीबद्ध करें कि सर्वेंट क्या पढ़ता और लिखता है, और उससे अधिक उजागर न करें। दो मेथड एक अच्छा आकार है।
- **फ़ील्ड सेट करने के बजाय नई वैल्यू लौटाने को प्राथमिकता दें।** अगर सेवा पाने वाले ऑब्जेक्ट अपरिवर्तनीय हो सकते हैं, तो सर्वेंट को `shifted(window, minutes)` जैसे फ़ंक्शन दें और हर क्लास को तय करने दें कि परिणाम कैसे लागू करना है। यह इनवेरिएंट को सेवा पाने वाली क्लासों के भीतर रखता है।
- **सर्वेंट को स्टेटलेस या केवल-कॉन्फ़िगरेशन रखें।** हर कॉल पर स्टेट जमा करने वाला सर्वेंट सुरक्षित रूप से साझा नहीं किया जा सकता।
- **सर्वेंट को इंजेक्ट करें।** इसे किसी भी दूसरे सहयोगी की तरह मानें और कंस्ट्रक्टर या [डिपेंडेंसी इंजेक्शन](../डिपेंडेंसी-इंजेक्शन/) के ज़रिए पास करें, ख़ासकर जब सेवा पाने वाले ऑब्जेक्ट उसे डेलिगेट करते हैं।
- **इसे सेवा के नाम पर रखें।** `SchedulingServant`, `MoveServant`, या बस `Scheduler` ठीक है; `Helper` या `Utils` से बचें, जो असंबंधित कोड आकर्षित करते हैं।
- **टेस्टिंग।** सर्वेंट को इंटरफ़ेस लागू करने वाले एक न्यूनतम नकली के विरुद्ध टेस्ट करें। तब हर सेवा पाने वाली क्लास को केवल एक टेस्ट चाहिए कि उसका इंटरफ़ेस कार्यान्वयन सही है।

## ज्ञात उपयोग

- इस पैटर्न पर Wikipedia लेख ज्यामितीय आकृतियों और एक `MoveServant` का उपयोग करता है जो किसी भी `Movable` आकृति को खिसकाता है, ऊपर वर्णित दोनों उपयोग शैलियों के साथ।
- Pecinovský, Pavlíčková और Pavlíček ने प्रोग्रामिंग सिखाने के अपने “design patterns first” तरीके में सर्वेंट का उपयोग एक शुरुआती, सरल पैटर्न के रूप में किया।
- Java की `java.util.Collections` क्लास `sort`, `shuffle` और `reverse` जैसे एल्गोरिद्म देती है जो किसी भी `List` पर काम करते हैं: एक सर्वेंट का स्टेटलेस, स्टैटिक रूप।
- [डोमेन-ड्रिवन डिज़ाइन](https://en.wikipedia.org/wiki/Domain-driven_design) में, कई एंटिटी पर उनके इंटरफ़ेस के ज़रिए काम करने वाली एक [डोमेन सर्विस](../डोमेन-सर्विस/) एक डोमेन नाम वाला सर्वेंट है।

## संबंधित पैटर्न

- [स्ट्रैटेजी](../स्ट्रैटेजी/): एक कॉन्टेक्स्ट, कई अदला-बदली योग्य एल्गोरिद्म; सर्वेंट कई क्लासों की सेवा करने वाला एक एल्गोरिद्म है।
- [विज़िटर](../विज़िटर/): यह भी ऑपरेशन को उन क्लासों के बाहर रखता है जिन पर वे कार्य करते हैं, लेकिन कंक्रीट क्लास पर डिस्पैच करता है; सर्वेंट उसे अनदेखा करता है।
- [डेलिगेशन](../डेलिगेशन/): सेवा पाने वाले ऑब्जेक्ट का सर्वेंट को काम सौंपना सर्वेंट को डेलिगेट मानकर डेलिगेशन है।
- [डोमेन सर्विस](../डोमेन-सर्विस/): उस स्टेटलेस डोमेन व्यवहार का DDD नाम जो किसी एक एंटिटी का नहीं।
- [मिक्सिन](../मिक्सिन/): व्यवहार को एक अलग ऑब्जेक्ट में रखने के बजाय हर क्लास में जोड़कर साझा करता है।
- [कमांड](../कमांड/): एक रिक्वेस्ट को एक ऑब्जेक्ट के रूप में लपेटता है; एक सर्वेंट एक टाइप पर संबंधित ऑपरेशन के एक परिवार को लपेटता है।
- [गॉड ऑब्जेक्ट](../गॉड-ऑब्जेक्ट/): वह जो एक सर्वेंट बन जाता है जब उसका इंटरफ़ेस और ज़िम्मेदारियाँ अनियंत्रित बढ़ती हैं।

## संदर्भ और आगे पढ़ने के लिए

- Rudolf Pecinovský, Jarmila Pavlíčková और Luboš Pavlíček, “Let's Modify the Objects-First Approach into Design-Patterns-First”, *Proceedings of the 11th Annual Conference on Innovation and Technology in Computer Science Education (ITiCSE)*, ACM, 2006।
- Wolfgang Pree, *Design Patterns for Object-Oriented Software Development*, Addison-Wesley, 1995। विश्लेषण करती है कि फ़्रेमवर्क टेम्पलेट और हुक मेथड के ज़रिए साझा व्यवहार को उसकी सेवा पाने वाली क्लासों से कैसे अलग करते हैं।
- Wikipedia, “Servant (design pattern)”। <https://en.wikipedia.org/wiki/Servant_(design_pattern)>
- Erich Gamma, Richard Helm, Ralph Johnson और John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994। Strategy और Visitor से तुलना के लिए।
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003। Services पर चर्चा देखें।
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018। साझा व्यवहार ले जाने के लिए “Move Function” और “Extract Class” देखें। <https://martinfowler.com/books/refactoring.html>
- Michi Henning और Steve Vinoski, *Advanced CORBA Programming with C++*, Addison-Wesley, 1999। “servant” के असंबंधित CORBA अर्थ के लिए।
