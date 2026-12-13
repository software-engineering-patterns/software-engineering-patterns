---
title: स्मार्ट कंस्ट्रक्टर
slug: स्मार्ट-कंस्ट्रक्टर
category: functional
kind: pattern
summary: एक type के कच्चे constructor को छिपाएँ और एक फ़ंक्शन उजागर करें जो इनपुट जाँचता है और एक वैध मान या एक स्पष्ट विफलता लौटाता है, ताकि अमान्य instances कभी बनाए न जा सकें।
aliases:
  - स्मार्ट कंस्ट्रक्टर
  - मान्यकारी कंस्ट्रक्टर
  - जाँचा हुआ फ़ैक्टरी
  - Smart Constructor
  - Validating Constructor
  - Checked Factory
tags:
  - type-safety
  - validation
  - domain-modeling
  - invariants
related:
  - ब्रांडेड-टाइप
  - पार्स-करें-वैलिडेट-नहीं
  - वैल्यू-ऑब्जेक्ट
  - रिज़ल्ट-टाइप
  - ऑप्शन-टाइप
  - अमान्य-स्टेट-को-अभिव्यक्त-न-होने-दें
  - कंस्ट्रक्टर-को-फ़ैक्टरी-फ़ंक्शन-से-बदलें
  - इनपुट-वैलिडेशन
---
# स्मार्ट कंस्ट्रक्टर

## सारांश

एक smart constructor किसी type का मान बनाने का एकमात्र सार्वजनिक तरीक़ा है। यह इनपुट को type के नियमों के विरुद्ध जाँचता है और या तो एक वैध मान या एक स्पष्ट विफलता लौटाता है, आमतौर पर एक [रिज़ल्ट टाइप](../रिज़ल्ट-टाइप/) या एक [ऑप्शन टाइप](../ऑप्शन-टाइप/)। क्योंकि कच्चा constructor छिपा है, आपके program में type का हर मान अपने नियमों को संतुष्ट करने के लिए ज्ञात है, और जो कोड एक प्राप्त करता है उसे कभी फिर से जाँचना नहीं पड़ता।

## अन्य नाम

मान्यकारी कंस्ट्रक्टर (validating constructor), जाँचा हुआ फ़ैक्टरी (checked factory)। object-oriented कोड में वही विचार एक निजी constructor के साथ एक static factory method के रूप में दिखता है।

## उद्देश्य

एक type के [invariants](https://en.wikipedia.org/wiki/Class_invariant) को निर्माण के एकल बिंदु पर लागू करें, ताकि एक मान का अस्तित्व इस बात का प्रमाण हो कि वह वैध है, और विफलता की संभावना को constructor के return type में दृश्य बनाएँ।

## समस्या

एक clinic का booking सिस्टम appointment slots को सादे objects के रूप में दर्शाता है:

```typescript
interface TimeSlot { start: Date; end: Date }
```

नियम सरल हैं: एक slot को समाप्त होने से पहले शुरू होना चाहिए, 15-मिनट की सीमा पर शुरू और समाप्त होना चाहिए, चार घंटे से अधिक नहीं चलना चाहिए, और खुलने के घंटों के भीतर पड़ना चाहिए। नियम booking form के handler में जाँचे जाते हैं। फिर mobile API जोड़ा जाता है और कोई आधी जाँचें कॉपी करता है। फिर एक bulk import job एक spreadsheet से slots बनाता है और कुछ नहीं जाँचता। फिर rescheduling सुविधा पुराने slots में मिनट जोड़कर नए slots बनाती है, और कोई 15-मिनट संरेखण फिर से नहीं जाँचता।

छह महीने बाद, calendar renderer एक ऐसे slot पर crash होता है जिसका अंत उसकी शुरुआत से पहले है, billing job एक 26-घंटे के appointment के लिए शुल्क लगाता है, और हर फ़ंक्शन जो एक `TimeSlot` को छूता है उसने अपना रक्षात्मक `if (slot.end <= slot.start)` उगा लिया है क्योंकि कोई डेटा पर भरोसा नहीं करता। जाँचें ग़ायब नहीं हैं; वे बिखरी, दोहराई, और असंगत हैं। हर नया पथ जो एक slot बनाता है उन्हें छोड़ने का एक नया मौक़ा है।

मूल कारण यह है कि `TimeSlot` को कोई भी, किसी भी चीज़ से बना सकता है। type कहता है “दो तारीख़ें”, जबकि domain कहता है “एक वैध appointment खिड़की”। उन दो कथनों के बीच का अंतर वह है जहाँ bugs रहते हैं।

## संदर्भ और प्रभावी कारक

- **invariants type के हैं, कॉलर के नहीं।** एक वैध slot के नियम इस पर निर्भर करके नहीं बदलते कि वह एक form, एक API, या एक import से आया।
- **निर्माण कई जगहों पर होता है।** हर नया प्रवेश बिंदु एक जाँच भूलने का अवसर है।
- **विफलता सामान्य है।** उपयोगकर्ता इनपुट अक्सर अमान्य होता है। अपेक्षित मामलों के लिए exceptions फेंकना विफलता को type system से छिपाता है और कॉलरों को अनुमान लगवाता है।
- **downstream कोड निश्चितता चाहता है।** billing, rendering, और सूचना कोड को वैधता मानने में सक्षम होना चाहिए, उसे फिर से सत्यापित करने के बजाय।
- **कुछ नियमों को संदर्भ चाहिए।** “खुलने के घंटों के भीतर” clinic के कॉन्फ़िगरेशन पर निर्भर करता है, इसलिए हर जाँच एक सादे constructor में फ़िट नहीं होती।
- **भाषा सीमाएँ।** TypeScript संरचनात्मक है, इसलिए एक constructor छिपाने में जान-बूझकर तकनीक लगती है: एक `private` constructor वाली एक class, एक module जो एक factory export नहीं करता, या एक [ब्रांडेड टाइप](../ब्रांडेड-टाइप/)।

## समाधान

कच्चे constructor को दुर्गम बनाएँ, और एक फ़ंक्शन export करें जो अमान्यीकृत इनपुट लेता है, हर नियम जाँचता है, और एक ऐसा type लौटाता है जो विफलता को स्पष्ट बनाता है। smart constructor type का एकल द्वार है। अगर एक मान मौजूद है, तो वह द्वार से गुज़रा।

प्रतिभागी हैं:

- **संरक्षित type**: वह type जिसके invariants सत्य होने चाहिए, जैसे `TimeSlot`। इसका कच्चा constructor निजी है, या इसका type branded है ताकि object literals इसे संतुष्ट न कर सकें।
- **Smart constructor**: `TimeSlot.create(start, end)` जैसा एक फ़ंक्शन जो नियम जाँचता है और `Result<TimeSlot, SlotError>` लौटाता है (या `TimeSlot | undefined` जब कारण मायने न रखे)।
- **त्रुटि type**: निर्माण क्यों विफल हुआ इसका एक विवरण, आदर्श रूप से एक discriminated union, ताकि कॉलर विशिष्ट विफलताओं पर प्रतिक्रिया कर सकें।
- **व्युत्पन्न ऑपरेशन**: फ़ंक्शन जो वैध मानों से नए मान उत्पन्न करते हैं (`slot.extendBy(minutes)`)। वे या तो निर्माण से invariant को बनाए रखते हैं या smart constructor से वापस गुज़रते हैं।

विचार Haskell समुदाय से आता है, जहाँ एक module अपने data constructor के बिना एक type export करता है और उसकी जगह एक जाँच फ़ंक्शन export करता है। HaskellWiki प्रविष्टि ठीक इसका वर्णन करती है: constructor को निजी रखें, एक फ़ंक्शन export करें जो run time पर नियम लागू करता है। पैटर्न [encapsulation](https://en.wikipedia.org/wiki/Encapsulation_(computer_programming)) के किसी रूप वाली किसी भी भाषा तक अच्छी तरह जाता है।

## संरचना

```mermaid
flowchart LR
    Form[booking form] --> SC["TimeSlot.create(start, end)"]
    Api[mobile API] --> SC
    Import[bulk import] --> SC
    SC -->|ok| Slot[TimeSlot: always valid]
    SC -->|error| Err["SlotError: reversed, misaligned, too long"]
    Slot --> Billing[billing]
    Slot --> Calendar[calendar]
    Slot --> Ext["slot.extendBy(m)"] --> SC
```

हर प्रवेश बिंदु एक फ़ंक्शन से होकर जाता है। सफलताएँ `TimeSlot` मान बनती हैं जिन्हें downstream उपभोक्ता फिर से जाँचे बिना स्वीकार करते हैं। विफलताएँ डेटा के रूप में वापस आती हैं, इसलिए हर प्रवेश बिंदु तय करता है कि उन्हें कैसे रिपोर्ट करना है: एक form एक field संदेश दिखाता है, API एक 422 लौटाता है, import job एक त्रुटि रिपोर्ट में एक पंक्ति लिखता है। नए slots निकालने वाले ऑपरेशन उसी द्वार से वापस जाते हैं।

## उदाहरण

एक छोटा `Result` type विफलता को स्पष्ट रखता है:

```typescript
type Result<T, E> = { ok: true; value: T } | { ok: false; error: E };
const ok = <T>(value: T): Result<T, never> => ({ ok: true, value });
const err = <E>(error: E): Result<never, E> => ({ ok: false, error });
```

संरक्षित type का एक निजी constructor है, इसलिए `new TimeSlot(...)` class के बाहर compile नहीं होता, और उसके fields केवल-पढ़ने योग्य हैं:

```typescript
type SlotError =
  | { kind: "invalid-date"; field: "start" | "end" }
  | { kind: "reversed" }
  | { kind: "misaligned"; minutes: number }
  | { kind: "too-long"; maxMinutes: number };

const SLOT_GRANULARITY_MIN = 15;
const MAX_SLOT_MIN = 240;
const MINUTE_MS = 60_000;

export class TimeSlot {
  private constructor(readonly start: Date, readonly end: Date) {}

  static create(start: Date, end: Date): Result<TimeSlot, SlotError> {
    if (Number.isNaN(start.getTime())) return err({ kind: "invalid-date", field: "start" });
    if (Number.isNaN(end.getTime())) return err({ kind: "invalid-date", field: "end" });
    if (end <= start) return err({ kind: "reversed" });

    for (const d of [start, end]) {
      const minutes = d.getUTCMinutes();
      if (minutes % SLOT_GRANULARITY_MIN !== 0 || d.getUTCSeconds() !== 0 || d.getUTCMilliseconds() !== 0) {
        return err({ kind: "misaligned", minutes });
      }
    }
    if (end.getTime() - start.getTime() > MAX_SLOT_MIN * MINUTE_MS) {
      return err({ kind: "too-long", maxMinutes: MAX_SLOT_MIN });
    }
    // Defensive copies: callers cannot mutate our dates later.
    return ok(new TimeSlot(new Date(start), new Date(end)));
  }

  get durationMinutes(): number {
    return (this.end.getTime() - this.start.getTime()) / MINUTE_MS;
  }

  // Derived values go back through the gate.
  extendBy(minutes: number): Result<TimeSlot, SlotError> {
    return TimeSlot.create(this.start, new Date(this.end.getTime() + minutes * MINUTE_MS));
  }

  overlaps(other: TimeSlot): boolean {
    return this.start < other.end && other.start < this.end;
  }
}
```

बाहरी संदर्भ चाहने वाले नियमों को ऊपर परतदार उनका अपना smart constructor मिलता है। खुलने के घंटे प्रति clinic भिन्न होते हैं, इसलिए एक दूसरा फ़ंक्शन कॉन्फ़िगरेशन लेता है और एक संकरा type लौटाता है:

```typescript
interface OpeningHours { opensAtHourUtc: number; closesAtHourUtc: number }

declare const bookable: unique symbol;
export type BookableSlot = TimeSlot & { readonly [bookable]: true };

type BookingError = SlotError | { kind: "outside-hours" };

export function toBookableSlot(slot: TimeSlot, hours: OpeningHours): Result<BookableSlot, BookingError> {
  const startHour = slot.start.getUTCHours();
  const endHour = slot.end.getUTCHours() + slot.end.getUTCMinutes() / 60;
  const sameDay = slot.start.toISOString().slice(0, 10) === slot.end.toISOString().slice(0, 10);
  if (!sameDay || startHour < hours.opensAtHourUtc || endHour > hours.closesAtHourUtc) {
    return err({ kind: "outside-hours" });
  }
  return ok(slot as BookableSlot);
}
```

अब प्रवेश बिंदु एक बार parse करते हैं और मूल तर्क अपने इनपुट पर भरोसा करता है। ध्यान दें कि `bookAppointment` में कोई जाँच नहीं है:

```typescript
declare function saveAppointment(patientId: string, slot: BookableSlot): Promise<string>;

async function bookAppointment(patientId: string, slot: BookableSlot): Promise<string> {
  // No validation here: the type guarantees it already happened.
  return saveAppointment(patientId, slot);
}

const messages: Record<BookingError["kind"], string> = {
  "invalid-date": "Please enter a valid date and time.",
  reversed: "The appointment must end after it starts.",
  misaligned: "Appointments start and end on the quarter hour.",
  "too-long": "Appointments can be at most four hours.",
  "outside-hours": "That time is outside opening hours.",
};

export async function handleBookingForm(form: { patientId: string; start: string; end: string }) {
  const hours: OpeningHours = { opensAtHourUtc: 8, closesAtHourUtc: 18 };
  const slot = TimeSlot.create(new Date(form.start), new Date(form.end));
  if (!slot.ok) return { status: 422, message: messages[slot.error.kind] };

  const bookableSlot = toBookableSlot(slot.value, hours);
  if (!bookableSlot.ok) return { status: 422, message: messages[bookableSlot.error.kind] };

  const id = await bookAppointment(form.patientId, bookableSlot.value);
  return { status: 201, message: `Booked ${id}` };
}

// @ts-expect-error: the constructor is private
const forged = new TimeSlot(new Date(), new Date(0));
```

`Record<BookingError["kind"], string>` तालिका त्रुटियों को एक union के रूप में मॉडल करने का एक छोटा बोनस है: एक नया विफलता प्रकार जोड़ें और compiler हर उस जगह की ओर इंगित करता है जिसे उसका वर्णन करना होगा।

## कब उपयोग करें

- एक type के अपने आकार से परे नियम हैं: श्रेणियाँ, formats, fields के बीच क्रम, ग़ैर-रिक्तता, या हिस्सों के बीच संगति।
- type के मान एक से अधिक जगह अविश्वसनीय इनपुट से बनाए जाते हैं।
- आप वही validation कई फ़ंक्शनों में दोहराया पाते हैं, या व्यावसायिक तर्क में गहरे रक्षात्मक जाँचें।
- निर्माण में विफलता एक अपेक्षित परिणाम है (उपयोगकर्ता इनपुट, imports) और कॉलरों को इसे जान-बूझकर संभालना होगा।
- आप एक [वैल्यू ऑब्जेक्ट](../वैल्यू-ऑब्जेक्ट/) चाहते हैं जिसकी वैधता आशा के बजाय गारंटीकृत हो।

## कब उपयोग न करें

- type के पास type system द्वारा पहले से कहे गए से परे कोई invariants नहीं। एक `{ name: string; quantity: number }` जो कोई भी मान स्वीकार करता है उसे किसी द्वार की ज़रूरत नहीं।
- अमान्य इनपुट एक प्रोग्रामिंग त्रुटि है, उपयोगकर्ता त्रुटि नहीं, और उसे ज़ोर से crash होना चाहिए। एक सादा constructor जो फेंकता है (या एक assertion) सरल है।
- भाषा नियम को सीधे type में कह सकती है। जब type system इसे व्यक्त कर सके तो एक runtime जाँच के बजाय literals का एक union या एक ग़ैर-रिक्त tuple type पसंद करें; [अमान्य स्टेट को अभिव्यक्त न होने दें](../अमान्य-स्टेट-को-अभिव्यक्त-न-होने-दें/) देखें।
- नियम परिवर्तनशील बाहरी स्थिति पर निर्भर करता है जो निर्माण के बाद बदल सकती है (stock स्तर, खाता शेष)। एक निर्मित मान चलते डेटा के विरुद्ध वैध नहीं रह सकता; उन नियमों को उपयोग के क्षण पर जाँचें।
- type एक सिस्टम सीमा पर एक सादा data transfer object है जिसका एकमात्र काम कच्चे इनपुट को एक parser तक ले जाना है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| invariants एक जगह, हर निर्माण पथ के लिए, लागू होते हैं | हर निर्माण स्थल को एक विफलता परिणाम संभालना होगा |
| downstream कोड अपने इनपुट पर भरोसा कर सकता है और रक्षात्मक जाँचें छोड़ सकता है | निजी constructors deserialization, ORMs, और टेस्ट fixtures को जटिल बनाते हैं |
| विफलता return type में स्पष्ट है, एक आश्चर्यजनक exception नहीं | संयुक्त validation (सभी त्रुटियाँ एकत्र करना) को अतिरिक्त मशीनरी चाहिए |
| त्रुटि types नियमों को दस्तावेज़ित करते हैं और उपयोगकर्ता-सामने संदेश चलाते हैं | बाहरी संदर्भ चाहने वाले नियम एक संदर्भ-मुक्त constructor में फ़िट नहीं होते |
| व्युत्पन्न मान वैध रहते हैं जब ऑपरेशन द्वार से गुज़रते हैं | अगर टीम लापरवाह है तो एक cast या reflection से बायपास करना आसान |

केंद्रीय तनाव किनारों पर सख़्ती और बाक़ी हर जगह सुविधा के बीच है। एक smart constructor validation की लागत को निर्माण के क्षण तक ले जाता है, जहाँ इसे एक बार और सबके द्वारा चुकाया जाता है। बदले में, शेष कोड सरल और अधिक भरोसेमंद बनता है। लागत उन जगहों पर दिखती है जो मान थोक में या विश्वसनीय स्रोतों (डेटाबेस पंक्तियाँ, टेस्ट डेटा) से बनाती हैं, और सामान्य उत्तर उन पथों को वैसे भी उसी द्वार से गुज़ारना है, ताकि गारंटी का कोई अपवाद न हो।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **अपेक्षित विफलताओं के लिए एक परिणाम लौटाएँ, फेंकें नहीं।** exceptions को वास्तविक bugs के लिए आरक्षित रखें। एक discriminated त्रुटि union के साथ एक `Result` कॉलरों को `try`/`catch` के बिना हर विफलता संभालने देता है।
- **जब उपयोगकर्ताओं को सभी त्रुटियाँ चाहिए तो उन्हें संचित करें।** पाँच अमान्य fields वाले एक form को पाँच संदेश दिखाने चाहिए। fields को स्वतंत्र रूप से मान्य करें और परिणाम संयोजित करें, एक [एप्लिकेटिव फ़ंक्टर](../एप्लिकेटिव-फ़ंक्टर/) शैली के संयोजन का काम।
- **परिवर्तनशील इनपुट कॉपी करें।** उदाहरण `Date` objects कॉपी करता है; अन्यथा एक कॉलर जाँच के बाद उन्हें संशोधित करके invariant तोड़ सकता है।
- **जाँचते समय सामान्यीकृत करें।** strings trim करें, emails lowercase करें, सही परिशुद्धता तक round करें। निर्मित मान मानक होना चाहिए ताकि समानता तुलनाएँ काम करें।
- **भंडारण से hydrate करना।** आपके अपने डेटाबेस से load की गई पंक्तियाँ लिखते समय वैध थीं, लेकिन नियम बदलते हैं। या तो उन्हें smart constructor से गुज़ारें और विफलताएँ संभालें (आमतौर पर logging और quarantine से), या एक स्पष्ट नाम वाला `unsafeFromTrusted` दें जो केवल repository द्वारा उपयोग हो।
- **constructor को संपूर्णता से टेस्ट करें।** यह वह एक जगह है जहाँ नियम रहते हैं, इसलिए property-आधारित tests और सीमा मामले यहाँ कहीं और से अधिक लाभ देते हैं।
- **अपनी भाषा के लिए छिपाने की तकनीक चुनें।** TypeScript में: एक `private constructor` वाली एक class, एक branded type जिसका एकमात्र cast constructor module में रहता है, या एक module जो type export करता है लेकिन object literal आकार नहीं। Haskell में: type को उसके data constructor के बिना export करें।

## ज्ञात उपयोग

- हैस्केल का `Data.List.NonEmpty.nonEmpty` एक साधारण सूची लेता है और `Maybe (NonEmpty a)` लौटाता है, पाठ्यपुस्तक smart constructor।
- रस्ट का `NonZero::new` (उदाहरण के लिए `NonZeroU32::new`) `Option` लौटाता है, और शून्य के लिए `None`।
- वेब platform का `URL.parse()` विकृत इनपुट के लिए `null` लौटाता है, जबकि `new URL()` फेंकता है; दोनों एक अमान्य URL object बनाने से इनकार करते हैं।
- जावा का `java.time.LocalDate.of(year, month, day)` 30 फ़रवरी जैसी असंभव तारीख़ों को एक `DateTimeException` के साथ अस्वीकार करता है।
- ज़ॉड (`safeParse`) और Effect Schema जैसी schema libraries अज्ञात इनपुट से मान्य, अक्सर branded, मान उत्पन्न करती हैं, एक schema से उत्पन्न smart constructors के रूप में कार्य करती हुई।

## संबंधित पैटर्न

- [ब्रांडेड टाइप](../ब्रांडेड-टाइप/): संरचनात्मक रूप से typed भाषाओं में मान्य मान को एक अलग type देता है; brand type बनाता है, smart constructor उसकी रक्षा करता है।
- [पार्स करें, वैलिडेट नहीं](../पार्स-करें-वैलिडेट-नहीं/): यह सिद्धांत कि एक जाँच को एक अधिक सटीक type उत्पन्न करना चाहिए; smart constructors इसका मुख्य उपकरण हैं।
- [वैल्यू ऑब्जेक्ट](../वैल्यू-ऑब्जेक्ट/): एक smart constructor एक ऐसा value object बनाने का स्वाभाविक तरीक़ा है जो हमेशा वैध हो।
- [रिज़ल्ट टाइप](../रिज़ल्ट-टाइप/) और [ऑप्शन टाइप](../ऑप्शन-टाइप/): वे return types जो विफलता को स्पष्ट बनाते हैं।
- [अमान्य स्टेट को अभिव्यक्त न होने दें](../अमान्य-स्टेट-को-अभिव्यक्त-न-होने-दें/): एक नियम को स्वयं type में encode करना पसंद करें; उन नियमों के लिए smart constructor उपयोग करें जिन्हें type system व्यक्त नहीं कर सकता।
- [कंस्ट्रक्टर को फ़ैक्टरी फ़ंक्शन से बदलें](../कंस्ट्रक्टर-को-फ़ैक्टरी-फ़ंक्शन-से-बदलें/): वह refactoring जो एक smart constructor को ज़रूरी फ़ंक्शन बनाती है।
- [इनपुट वैलिडेशन](../इनपुट-वैलिडेशन/): सिस्टम सीमाओं पर सुरक्षा अभ्यास; एक smart constructor उसका परिणाम एक type के रूप में domain में ले जाता है।

## संदर्भ और आगे पढ़ने के लिए

- HaskellWiki, “Smart constructors”। <https://wiki.haskell.org/Smart_constructors>
- Alexis King, “Parse, don't validate”, 2019। <https://lexi-lambda.github.io/blog/2019/11/05/parse-don-t-validate/>
- Scott Wlaschin, *Domain Modeling Made Functional*, Pragmatic Bookshelf, 2018। F# में बाधित types और उनके constructors को कवर करती है। <https://pragprog.com/titles/swdddf/domain-modeling-made-functional/>
- Yaron Minsky, “Effective ML Revisited”, Jane Street Tech Blog, 2011। वाक्यांश “make illegal states unrepresentable” का स्रोत। <https://blog.janestreet.com/effective-ml-revisited/>
- Joshua Bloch, *Effective Java*, तीसरा संस्करण, Addison-Wesley, 2018, Item 1, “Consider static factory methods instead of constructors”।
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003। factories और invariants पर अध्याय देखें। <https://www.domainlanguage.com/ddd/>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018। “Replace Constructor with Factory Function” देखें। <https://martinfowler.com/books/refactoring.html>
- Haskell `base` दस्तावेज़ीकरण, “Data.List.NonEmpty”। <https://hackage.haskell.org/package/base/docs/Data-List-NonEmpty.html>
- Rust मानक library दस्तावेज़ीकरण, “NonZero”। <https://doc.rust-lang.org/std/num/struct.NonZero.html>
