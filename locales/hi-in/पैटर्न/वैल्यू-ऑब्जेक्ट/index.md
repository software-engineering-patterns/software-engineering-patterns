---
title: वैल्यू ऑब्जेक्ट
slug: वैल्यू-ऑब्जेक्ट
category: enterprise-application
kind: pattern
summary: एक छोटा, आमतौर पर अपरिवर्तनीय ऑब्जेक्ट जिसकी समानता पहचान के बजाय उसके रखे मानों पर आधारित है, जैसे एक तिथि सीमा, एक ईमेल पता, या धन की एक राशि।
aliases:
  - वैल्यू ऑब्जेक्ट
  - मान ऑब्जेक्ट
  - मान टाइप
  - Value Object
  - Value Type
tags:
  - poeaa
  - domain-driven-design
  - immutability
  - modeling
related:
  - मनी
  - एंटिटी
  - अपरिवर्तनीय-ऑब्जेक्ट
  - एम्बेडेड-वैल्यू
  - प्रिमिटिव-ऑब्सेशन
  - प्रिमिटिव-को-ऑब्जेक्ट-से-बदलें
  - रेफ़रेंस-को-वैल्यू-में-बदलें
  - स्मार्ट-कंस्ट्रक्टर
---
# वैल्यू ऑब्जेक्ट

## सारांश

एक Value Object एक वर्णनात्मक अवधारणा को, जैसे एक तिथि सीमा, एक ईमेल पता, एक मात्रा, या धन की एक राशि, एक ऐसे ऑब्जेक्ट के रूप में मॉडल करता है जिसकी पहचान उसके मानों से अधिक कुछ नहीं। समान मानों वाले दो value objects परस्पर बदलने योग्य हैं, इसलिए समानता मानों की तुलना करती है, संदर्भों की नहीं। क्योंकि वे परस्पर बदलने योग्य हैं, value objects को अपरिवर्तनीय होना चाहिए: आप एक को बदल देते हैं, उसे कभी संपादित नहीं करते। वे छोटे, धारदार निर्माण खंड हैं जो एक डोमेन मॉडल को ईमानदार रखते हैं।

## अन्य नाम

मान टाइप (Value Type)। Ward Cunningham का पहले का “Whole Value” पैटर्न उसी सहज बुद्धि का वर्णन करता है: डोमेन की एक मात्रा को एक ऐसे ऑब्जेक्ट के रूप में दर्शाएँ जो अपना अर्थ स्वयं वहन करे, न कि एक नंगी संख्या या string के रूप में।

## उद्देश्य

अपनी विशेषताओं से परिभाषित एक डोमेन अवधारणा को मान-आधारित समानता वाले एक स्व-सत्यापित, अपरिवर्तनीय ऑब्जेक्ट के रूप में दर्शाएँ, ताकि उसे aliasing बग के बिना स्वतंत्र रूप से साझा, कॉपी, तुलना, और पास किया जा सके, और ताकि उस अवधारणा के नियम एक जगह रहें।

## समस्या

एक छोटी होटल श्रृंखला की बुकिंग सर्विस की कल्पना करें। एक बुकिंग में एक अतिथि ईमेल और एक check-in और check-out तिथि है। पहले संस्करण में वे सादे फ़ील्ड हैं:

```typescript
interface Booking {
  roomId: string;
  guestEmail: string;
  checkIn: Date;
  checkOut: Date;
}
```

एक वर्ष में, निम्नलिखित बग tracker में आते हैं:

- **Aliasing।** एक स्टाफ़ टूल एक दूसरे कमरे के लिए एक समान बुकिंग बनाने के लिए एक बुकिंग कॉपी करता है: `{ ...original, roomId: "204" }`। spread उन्हीं `Date` ऑब्जेक्ट का संदर्भ कॉपी करता है। जब क्लर्क `copy.checkOut.setDate(copy.checkOut.getDate() + 1)` से दूसरा प्रवास बढ़ाता है, तो पहली बुकिंग का checkout भी खिसक जाता है। Fowler इसे [aliasing bug](https://martinfowler.com/bliki/AliasingBug.html) कहते हैं, और यह केवल इसलिए मौजूद है क्योंकि एक परिवर्तनशील ऑब्जेक्ट को एक मान के रूप में माना जा रहा है।
- **बिखरे नियम।** “check-out check-in के बाद होना चाहिए” वेब फ़ॉर्म, API handler, और import जॉब में लागू है, हर एक में थोड़ा अलग। import जॉब शून्य-रात्रि प्रवास स्वीकार करता है।
- **ग़लत समानता।** डुप्लिकेट पहचान `a.checkIn === b.checkIn` करती है, जो संदर्भों की तुलना करता है और दो अलग से parse की गई तिथियों के लिए हमेशा false है।
- **असंगत सामान्यीकरण।** `Pat@Example.COM` और `Pat@example.com` दो अतिथि प्रोफ़ाइल बनाते हैं क्योंकि कोई इस पर सहमत नहीं हुआ कि ईमेल को कहाँ सामान्य करना है।
- **डुप्लिकेट गणनाएँ।** रातों की संख्या चार जगह गणित की जाती है, जिनमें से एक daylight saving time ग़लत करती है क्योंकि वह स्थानीय-समय मिलीसेकंड को 24 घंटे से भाग देती है।

हर बग छोटा है। एक साथ वे [प्रिमिटिव ऑब्सेशन](../प्रिमिटिव-ऑब्सेशन/) गंध हैं: नियमों वाली एक डोमेन अवधारणा एक सामान्य-उद्देश्य टाइप द्वारा दर्शाई गई है जो उनमें से कोई नहीं जानता।

## संदर्भ और प्रभावी कारक

- **कुछ अवधारणाओं की कोई पहचान नहीं।** एक अतिथि की पहचान है (वही अतिथि अपना ईमेल बदल सकता है)। एक तिथि सीमा की नहीं: उन्हीं रातों को कवर करने वाली दो सीमाएँ एक ही सीमा हैं।
- **संदर्भ साझा करने में सस्ते और बदलने में ख़तरनाक हैं।** एक ऑब्जेक्ट साझा करना तब तक कुशल है जब तक कोई उसे वहीं न बदल दे।
- **सत्यापन एक अकेला घर चाहता है।** अगर हर कॉलर सत्यापित करता है, तो हर कॉलर अलग तरह से सत्यापित करता है।
- **भाषाएँ डिफ़ॉल्ट रूप से संदर्भ समानता उपयोग करती हैं।** JavaScript में, `===`, `Map` keys, और `Set` सदस्यता सभी ऑब्जेक्ट के लिए संदर्भों की तुलना करते हैं।
- **छोटे टाइप की एक लागत है।** हर नए टाइप को निर्माण, serialization, persistence मैपिंग, और एक ऐसा नाम चाहिए जिस पर लोग सहमत हों।
- **persistence सपाट कॉलम पसंद करता है।** डेटाबेस एक तिथि सीमा को दो कॉलम के रूप में संग्रहीत करते हैं, एक ऑब्जेक्ट के रूप में नहीं।

## समाधान

अवधारणा को एक छोटी क्लास में लपेटें जो:

1. **निर्माण पर सत्यापित करती है।** एक private constructor और एक static factory (एक [स्मार्ट कंस्ट्रक्टर](../स्मार्ट-कंस्ट्रक्टर/)) सुनिश्चित करते हैं कि कोई अमान्य इंस्टेंस मौजूद न हो सके। एक बार आप एक `DateRange` रखते हैं, तो वह एक मान्य सीमा है।
2. **अपरिवर्तनीय है।** सभी फ़ील्ड केवल-पठन हैं, और “बदलने वाले” ऑपरेशन एक नया इंस्टेंस लौटाते हैं। यह aliasing बग पूरी तरह हटाता है: एक अपरिवर्तनीय मान साझा करना हमेशा सुरक्षित है। ([अपरिवर्तनीय ऑब्जेक्ट](../अपरिवर्तनीय-ऑब्जेक्ट/) देखें।)
3. **मान से तुलना करती है।** एक `equals` मेथड विशेषताओं की तुलना करती है। जब भाषा अनुमति दे, तो समानता और hashing भी override करें; TypeScript में आप `equals` और, जब आपको hashed संग्रह चाहिए, एक मानक string `key` देते हैं।
4. **अपने व्यवहार की मालिक है।** `nights`, `overlaps`, और `extendBy` जैसी मेथड मान पर रहती हैं, कोडबेस में बिखरे utility फ़ंक्शनों में नहीं।

प्रतिभागी बस हैं:

- **Value object**: मान समानता और डोमेन व्यवहार वाला अपरिवर्तनीय टाइप।
- **मालिक**: आमतौर पर एक [एंटिटी](../एंटिटी/) या एक और value object जो मानों को विशेषताओं के रूप में रखता है और उन्हें बदलने के बजाय प्रतिस्थापित करता है।

Value objects [Domain-Driven Design](https://en.wikipedia.org/wiki/Domain-driven_design) के केंद्र में हैं, जहाँ Eric Evans उनकी तुलना entities से करते हैं: एक entity पहचान के एक धागे से परिभाषित है जो बदलाव के दौरान बना रहता है, एक value object केवल अपनी विशेषताओं से। *Patterns of Enterprise Application Architecture* (PoEAA) में, Fowler Value Object को एक आधार पैटर्न के रूप में प्रस्तुत करते हैं और नोट करते हैं कि निर्णायक प्रश्न यह है कि समानता पहचान पर आधारित है या मानों पर। [मनी](../मनी/) सबसे प्रसिद्ध value object है और उसे अपनी प्रविष्टि मिलती है।

## संरचना

```mermaid
classDiagram
    class Booking {
        +id: string
        +roomId: string
        +guest: EmailAddress
        +stay: DateRange
        +extend(nights)
    }
    class DateRange {
        <<value object>>
        +checkIn: string
        +checkOut: string
        +nights: number
        +overlaps(other) boolean
        +extendBy(nights) DateRange
        +equals(other) boolean
    }
    class EmailAddress {
        <<value object>>
        +value: string
        +domain: string
        +equals(other) boolean
    }
    Booking *-- DateRange
    Booking *-- EmailAddress
```

`Booking` एक entity है: इसकी एक id है और इसकी स्टेट समय के साथ बदलती है। इसकी विशेषताएँ `stay` और `guest` मान हैं। जब एक प्रवास बढ़ाया जाता है, तो बुकिंग अपनी `DateRange` को `extendBy` द्वारा लौटाई एक नई से बदल देती है; पुरानी सीमा कभी संशोधित नहीं होती, इसलिए उसे रखने वाला कोई भी दूसरा कोड अप्रभावित है।

## उदाहरण

एक साझा त्रुटि टाइप और दो value objects। तिथियाँ UTC में Unix epoch से दिन संख्याओं के रूप में संग्रहीत हैं, जो होटल रातों जैसी पूरे-दिन की अवधारणाओं के लिए समय क्षेत्रों और daylight saving time से बचता है।

```typescript
export class InvalidValueError extends Error {
  constructor(kind: string, raw: string) {
    super(`Invalid ${kind}: "${raw}"`);
    this.name = "InvalidValueError";
  }
}

const DAY_MS = 86_400_000;

function toEpochDay(iso: string): number {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) throw new InvalidValueError("date", iso);
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const ms = Date.UTC(year, month - 1, day);
  const check = new Date(ms);
  if (check.getUTCMonth() !== month - 1 || check.getUTCDate() !== day) throw new InvalidValueError("date", iso);
  return ms / DAY_MS;
}

const toIso = (epochDay: number): string => new Date(epochDay * DAY_MS).toISOString().slice(0, 10);

export class DateRange {
  private constructor(private readonly start: number, private readonly end: number) {
    Object.freeze(this);
  }

  static of(checkIn: string, checkOut: string): DateRange {
    const start = toEpochDay(checkIn);
    const end = toEpochDay(checkOut);
    if (end <= start) throw new InvalidValueError("date range", `${checkIn}..${checkOut}`);
    return new DateRange(start, end);
  }

  get checkIn(): string { return toIso(this.start); }
  get checkOut(): string { return toIso(this.end); }
  get nights(): number { return this.end - this.start; }

  overlaps(other: DateRange): boolean {
    return this.start < other.end && other.start < this.end;
  }

  includesNightOf(date: string): boolean {
    const day = toEpochDay(date);
    return day >= this.start && day < this.end;
  }

  extendBy(nights: number): DateRange {
    if (!Number.isInteger(nights) || this.end + nights <= this.start) {
      throw new InvalidValueError("extension", String(nights));
    }
    return new DateRange(this.start, this.end + nights);
  }

  equals(other: DateRange): boolean {
    return this.start === other.start && this.end === other.end;
  }

  get key(): string { return `${this.checkIn}/${this.checkOut}`; }
  toString(): string { return this.key; }
  toJSON(): { checkIn: string; checkOut: string } { return { checkIn: this.checkIn, checkOut: this.checkOut }; }
}

export class EmailAddress {
  private constructor(readonly value: string) {
    Object.freeze(this);
  }

  static parse(raw: string): EmailAddress {
    const trimmed = raw.trim();
    const at = trimmed.lastIndexOf("@");
    if (at < 1 || at === trimmed.length - 1 || /\s/.test(trimmed)) throw new InvalidValueError("email", raw);
    // The domain part is case-insensitive; the local part is kept as entered.
    return new EmailAddress(`${trimmed.slice(0, at)}@${trimmed.slice(at + 1).toLowerCase()}`);
  }

  get domain(): string { return this.value.slice(this.value.lastIndexOf("@") + 1); }
  equals(other: EmailAddress): boolean { return this.value === other.value; }
  toString(): string { return this.value; }
  toJSON(): string { return this.value; }
}
```

entity मान रखती है और उन्हें प्रतिस्थापित करती है। यह कभी एक के अंदर पहुँचकर उसे नहीं बदलती:

```typescript
export class Booking {
  constructor(
    readonly id: string,
    readonly roomId: string,
    private guestEmail: EmailAddress,
    private dates: DateRange,
  ) {}

  get guest(): EmailAddress { return this.guestEmail; }
  get stay(): DateRange { return this.dates; }

  extend(nights: number): void {
    this.dates = this.dates.extendBy(nights); // replace, never mutate
  }

  changeGuestEmail(email: EmailAddress): void {
    this.guestEmail = email;
  }

  conflictsWith(other: Booking): boolean {
    return this.roomId === other.roomId && this.id !== other.id && this.stay.overlaps(other.stay);
  }
}

// Usage
const stay = DateRange.of("2026-07-10", "2026-07-13");
const first = new Booking("b-1", "203", EmailAddress.parse(" Pat@Example.COM "), stay);
const second = new Booking("b-2", "204", EmailAddress.parse("pat@example.com"), stay); // sharing is safe

second.extend(1);
console.log(first.stay.toString(), second.stay.toString()); // 2026-07-10/2026-07-13 2026-07-10/2026-07-14
console.log(first.guest.equals(second.guest));              // false: local part case is preserved
console.log(stay.equals(DateRange.of("2026-07-10", "2026-07-13"))); // true
console.log(stay === DateRange.of("2026-07-10", "2026-07-13"));      // false: never use === for values

// JavaScript collections compare object references, so key by the canonical string.
const nightsByRange = new Map<string, number>();
nightsByRange.set(stay.key, stay.nights);
console.log(nightsByRange.get(DateRange.of("2026-07-10", "2026-07-13").key)); // 3

DateRange.of("2026-02-30", "2026-03-02"); // throws InvalidValueError: Invalid date: "2026-02-30"
```

ध्यान दें कि क्या ग़ायब हुआ। “check-in के बाद check-out” नियम, रात गिनती, overlap जाँच, और ईमेल सामान्यीकरण हर एक ठीक एक बार मौजूद है। समस्या वाला aliasing बग नहीं हो सकता, क्योंकि `extend` एक नई सीमा बदल देता है और साझा वाली जमी हुई है। और कोई भी फ़ंक्शन जो एक `DateRange` प्राप्त करता है सत्यापन छोड़ सकता है, क्योंकि एक अमान्य बनाई ही नहीं जा सकती।

## कब उपयोग करें

- एक अवधारणा पूरी तरह अपनी विशेषताओं से परिभाषित है: राशियाँ, मात्राएँ, माप, सीमाएँ, निर्देशांक, पते, SKUs या ISBNs जैसे आइडेंटिफ़ायर, ईमेल पते, रंग।
- एक primitive (`string`, `number`, `Date`) ऐसे नियम ढोता है जो वर्तमान में कई जगह जाँचे जाते हैं।
- कई फ़ील्ड हमेशा एक साथ यात्रा करते हैं (एक शुरुआत और एक अंत, एक राशि और एक मुद्रा, एक अक्षांश और एक देशांतर); यह [डेटा क्लम्प्स](../डेटा-क्लम्प्स/) गंध है।
- आप एक ऑब्जेक्ट को कई मालिकों के बीच साझा कर रहे हैं और aliasing बग को बाहर करना है।
- आप चाहते हैं कि फ़ंक्शन signatures वह कहें जो उनका मतलब है: `reserve(room: string, from: Date, to: Date)` के बजाय `reserve(room: RoomNumber, stay: DateRange)`।

## कब उपयोग न करें

- चीज़ की एक पहचान है जो उसकी विशेषताओं के बदलने के दौरान बनी रहती है, जैसे एक ग्राहक, एक ऑर्डर, या एक बैंक खाता। इसे एक [एंटिटी](../एंटिटी/) के रूप में मॉडल करें।
- डेटा बिना व्यवहार के एक सीमा पार करने वाला एक अस्थायी वाहक है, जैसे एक अनुरोध payload। एक [डेटा ट्रांसफ़र ऑब्जेक्ट](../डेटा-ट्रांसफ़र-ऑब्जेक्ट/) पर्याप्त है; उसे किनारे पर value objects में बदलें।
- अतिरिक्त टाइप कुछ नहीं जोड़ता: एक loop counter के लिए एक सादा `number` या एक `boolean` फ़्लैग ठीक है।
- आपको केवल compiler से दो strings को मिलाने से रोकना है, बिना व्यवहार या सत्यापन के। एक [ब्रांडेड टाइप](../ब्रांडेड-टाइप/) हल्का है।
- एक तंग संख्यात्मक loop में जहाँ लाखों छोटे ऑब्जेक्ट आवंटित करना मापने योग्य रूप से बहुत धीमा है। गर्म loop के अंदर primitives रखें और परिणामों को लपेटें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| सत्यापन और डोमेन नियम एक जगह रहते हैं | नाम देने, बनाने, serialize करने, और storage से मैप करने को अधिक टाइप |
| अपरिवर्तनीय मान साझा करने, कैश करने, और threads में उपयोग करने के लिए सुरक्षित हैं | हर “बदलाव” एक नया ऑब्जेक्ट आवंटित करता है |
| मान समानता उससे मेल खाती है जैसे डोमेन अवधारणा के बारे में बात करता है | JavaScript कोई native मान समानता नहीं देता; आपको `equals` और keys सुसंगत रूप से उपयोग करने होंगे |
| signatures स्व-प्रलेखित और टाइप-जाँचे बन जाते हैं | persistence और serialization को स्पष्ट मैपिंग कोड चाहिए |
| निर्माण से aliasing बग हटाता है | विचार में नई टीमें सब कुछ लपेट सकती हैं, पहचान वाली अवधारणाओं सहित |

केंद्रीय तनाव अभिव्यंजकता और औपचारिकता के बीच है। एक primitive बनाने में सहज है और तब तक कुछ नहीं लेता जब तक उसके नियम हर जगह लीक न होने लगें; एक value object एक क्लास, एक factory, और कुछ मैपिंग लेता है, और फिर हर बार चुकाता है जब एक कॉलर बिना जाँचे उस पर भरोसा कर सके। उन अवधारणाओं के लिए value objects बनाएँ जो नियम ढोती हैं या समूहों में यात्रा करती हैं, और वास्तव में नियम-मुक्त डेटा को primitive रहने दें। अपरिवर्तनीयता वह हिस्सा है जिस पर समझौता नहीं करना: एक परिवर्तनशील “value object” दोनों दुनियाओं में सबसे बुरा है, एक क्लास की लागत और एक साझा संदर्भ के aliasing बग के साथ।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **जमाएँ, और फ़ील्ड को केवल-पठन बनाएँ।** `readonly` केवल compiler द्वारा लागू है; `Object.freeze(this)` रन-टाइम परिवर्तन भी रोकता है। जमाना उथला है, इसलिए एक value object को केवल primitives या दूसरे अपरिवर्तनीय मान रखने चाहिए।
- **कभी परिवर्तनशील आंतरिक भाग उजागर न करें।** एक संग्रहीत `Date` या array लौटाना कॉलरों को उसे बदलने देता है। primitives संग्रहीत करें (जैसा उदाहरण दिन संख्याओं के साथ करता है) या कॉपी लौटाएँ।
- **संग्रहों के लिए एक मानक key दें।** `Map` और `Set` ऑब्जेक्ट को संदर्भ से तुलना करते हैं। एक `key` string, या एक interning कैश जो समान मानों के लिए वही इंस्टेंस लौटाता है, मानों को keys के रूप में उपयोग योग्य बनाता है।
- **जानबूझकर serialize करें।** `toJSON` तार फ़ॉर्मेट नियंत्रित करता है; एक मेल खाता static parse फ़ंक्शन मान पुनर्स्थापित करता है। एक सामान्य serializer को factory और उसके सत्यापन को दरकिनार करके इंस्टेंस फिर से बनाने न दें।
- **कॉलम के रूप में persist करें, टेबल के रूप में नहीं।** एक मान को उसके मालिक की टेबल में [एम्बेडेड वैल्यू](../एम्बेडेड-वैल्यू/) से मैप करें, या जटिल होने पर [सीरियलाइज़्ड LOB](../सीरियलाइज़्ड-lob/) से एक अकेले कॉलम में। मान शायद ही कभी अपनी टेबल के हक़दार हैं और डोमेन में कभी अपने पहचान कॉलम के हक़दार नहीं।
- **refactoring से पहुँचें।** [प्रिमिटिव को ऑब्जेक्ट से बदलें](../प्रिमिटिव-को-ऑब्जेक्ट-से-बदलें/) एक primitive के लिए एक value object लाता है; [रेफ़रेंस को वैल्यू में बदलें](../रेफ़रेंस-को-वैल्यू-में-बदलें/) एक साझा परिवर्तनशील ऑब्जेक्ट को एक अपरिवर्तनीय मान में बदलता है।
- **शुद्ध फ़ंक्शनों की तरह टेस्ट करें।** value objects की कोई निर्भरता नहीं, इसलिए उनके टेस्ट तेज़ और संपूर्ण हैं: निर्माण नियम, समानता, और हर ऑपरेशन।
- **जहाँ भाषा सपोर्ट मौजूद हो उसे उपयोग करें।** Java records, C# record टाइप, और Kotlin data classes बॉक्स से बाहर मान समानता देते हैं; TypeScript नहीं देता, इसलिए `equals` मेथड को उन फ़ील्ड के पास रखें जिनकी वह तुलना करती है।

## ज्ञात उपयोग

- Java प्लेटफ़ॉर्म के `java.time` टाइप (`LocalDate`, `Duration`, `Instant`) मान समानता वाले अपरिवर्तनीय मान हैं, परिवर्तनशील `java.util.Date` की एक सीधी प्रतिक्रिया।
- `java.math.BigDecimal` और Python का `decimal.Decimal` अपरिवर्तनीय संख्यात्मक मान हैं।
- C# `record` टाइप और Java `record` क्लास संरचनात्मक समानता वाले मान-जैसे टाइप के लिए डिज़ाइन की भाषा सुविधाएँ हैं।
- Microsoft का .NET microservices आर्किटेक्चर मार्गदर्शन अपने domain-driven design अध्यायों में एक `Address` उदाहरण के साथ एक `ValueObject` आधार क्लास दिखाता है।
- Java, C#, Python, और JavaScript में strings अपरिवर्तनीय मान हैं, यही कारण है कि उन्हें रक्षात्मक कॉपी के बिना साझा और keys के रूप में उपयोग किया जा सकता है।

## संबंधित पैटर्न

- [मनी](../मनी/): राशियों और मुद्राओं के लिए एक value object, अंकगणित, rounding, और आवंटन नियमों के साथ।
- [एंटिटी](../एंटिटी/): पहचान और एक जीवनचक्र वाला समकक्ष; entities value objects को विशेषताओं के रूप में रखती हैं।
- [अपरिवर्तनीय ऑब्जेक्ट](../अपरिवर्तनीय-ऑब्जेक्ट/): सामान्य तकनीक; value objects उसके ऊपर मान समानता और डोमेन व्यवहार जोड़ते हैं।
- [एम्बेडेड वैल्यू](../एम्बेडेड-वैल्यू/): एक value object के फ़ील्ड को उसके मालिक की टेबल के अंदर कैसे संग्रहीत करें।
- [प्रिमिटिव ऑब्सेशन](../प्रिमिटिव-ऑब्सेशन/): वह गंध जिसे value objects ठीक करते हैं।
- [प्रिमिटिव को ऑब्जेक्ट से बदलें](../प्रिमिटिव-को-ऑब्जेक्ट-से-बदलें/): वह refactoring जो एक value object लाती है।
- [रेफ़रेंस को वैल्यू में बदलें](../रेफ़रेंस-को-वैल्यू-में-बदलें/): वह refactoring जो एक साझा परिवर्तनशील ऑब्जेक्ट को एक मान में बदलती है।
- [स्मार्ट कंस्ट्रक्टर](../स्मार्ट-कंस्ट्रक्टर/): वह निर्माण तकनीक जो गारंटी देती है कि हर इंस्टेंस मान्य है।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002। कैटलॉग प्रविष्टियाँ “Value Object” और “Money”। <https://martinfowler.com/books/eaa.html>
- Martin Fowler, “Value Object”, martinfowler.com पर कैटलॉग सारांश। <https://martinfowler.com/eaaCatalog/valueObject.html>
- Martin Fowler, “ValueObject”, martinfowler.com bliki, 2016। <https://martinfowler.com/bliki/ValueObject.html>
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003। अध्याय 5 entities और value objects की तुलना करता है।
- Vaughn Vernon, *Implementing Domain-Driven Design*, Addison-Wesley, 2013। value objects डिज़ाइन करने पर एक पूरा अध्याय।
- Dan Bergh Johnsson, Daniel Deogun और Daniel Sawano, *Secure by Design*, Manning, 2019। “domain primitives” प्रस्तुत करती है, एक सुरक्षा उपाय के रूप में उपयोग किए value objects। <https://www.manning.com/books/secure-by-design>
- Ward Cunningham, “The CHECKS Pattern Language of Information Integrity”, James O. Coplien और Douglas C. Schmidt (संपादक), *Pattern Languages of Program Design*, Addison-Wesley, 1995 में। “Whole Value” पैटर्न शामिल है।
- Microsoft, “Implement value objects”, .NET Microservices: Architecture for Containerized .NET Applications। <https://learn.microsoft.com/en-us/dotnet/architecture/microservices/microservice-ddd-cqrs-patterns/implement-value-objects>
- Wikipedia, “Value object”। <https://en.wikipedia.org/wiki/Value_object>
