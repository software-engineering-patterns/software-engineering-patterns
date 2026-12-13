---
title: डेटा क्लम्प्स
slug: डेटा-क्लम्प्स
category: code-smells
kind: code-smell
summary: वही कुछ data items fields और parameter सूचियों के ज़रिए एक साथ यात्रा करते रहते हैं बिना कभी अपना एक object बनाए जाने के।
aliases:
  - डेटा गुच्छे
  - डेटा क्लंप्स
  - Data Clumps
tags:
  - refactoring
  - parameters
  - domain-modeling
  - abstraction
related:
  - लंबी-पैरामीटर-सूची
  - प्रिमिटिव-ऑब्सेशन
  - पैरामीटर-ऑब्जेक्ट-लाएँ
  - क्लास-निकालें
  - पूरा-ऑब्जेक्ट-बनाए-रखें
  - वैल्यू-ऑब्जेक्ट
  - डेटा-क्लास
  - फ़ीचर-एनवी
---
# डेटा क्लम्प्स

## सारांश

Data Clumps मानों के समूह हैं जो एक साथ दिखते रहते हैं: कई classes में वही तीन या चार fields, कई function signatures में वही मुट्ठी भर parameters। एक शुरुआती समय, एक अंत समय, और एक समय क्षेत्र। एक गली, एक शहर, एक postal code, और एक देश। एक राशि और एक मुद्रा। वे स्पष्ट रूप से एक साथ हैं, फिर भी कोड कभी ऐसा नहीं कहता, इसलिए हर function को उन सभी को अलग से स्वीकार, validate, और आगे पास करना पड़ता है। इलाज गुच्छे को एक नाम और एक type देना है, और फिर व्यवहार को इसके चारों ओर इकट्ठा होने देना।

## लक्षण

- parameters का वही समूह, उसी या लगभग उसी क्रम में, कई function signatures में दिखता है: calendar, booking सर्विस, conflict checker, और reminder scheduler में `(startsAt, endsAt, timeZone)`।
- कई classes मेल खाते prefixes के साथ fields का वही set घोषित करती हैं: `shippingStreet`, `shippingCity`, `shippingPostalCode` के बगल में `billingStreet`, `billingCity`, `billingPostalCode`।
- database tables, API payloads, और form models वही column समूह दोहराते हैं।
- समूह के लिए validation (अंत शुरुआत के बाद, postal code देश के लिए मान्य) हर जगह दोहराया जाता है जहाँ समूह प्राप्त होता है, या उनमें से कुछ स्थानों पर लापता है।
- callers कभी-कभी मानों को ग़लत क्रम में पास करते हैं और compiler मदद नहीं कर सकता, क्योंकि वे सभी एक type साझा करते हैं।
- छोटे helper functions गुच्छा लेते हैं और उससे कुछ गणना करते हैं (अवधि, formatted पता), modules में बिखरे।

Fowler और Beck एक स्पष्ट परीक्षण पेश करते हैं: मानों में से एक को हटाएँ। अगर बाक़ी अब अपने आप अर्थपूर्ण नहीं हैं, तो वे एक गुच्छा बनाते हैं और एक object बनना चाहते हैं। अपने अंत समय के बिना एक शुरुआती समय आधा विचार है; अपने देश के बिना एक postal code अस्पष्ट है।

## यह नुकसानदेह क्यों है

एक data clump एक लापता अवधारणा है। domain में एक “time slot” या एक “पता” है, लेकिन कोड में केवल ढीले मान हैं, इसलिए वह सब कुछ जिसका उस विचार को स्वामी होना चाहिए कहीं और समाप्त होता है।

- **signatures लंबे और नाज़ुक हो जाते हैं।** अवधारणा को छूने वाला हर function एक के बजाय तीन या चार parameters लेता है। यह अकेले [लंबी पैरामीटर सूची](../लंबी-पैरामीटर-सूची/) smell पैदा करता है, और एक पाँचवाँ सदस्य जोड़ना (मान लीजिए, बाद में जोड़ा गया एक समय क्षेत्र) का मतलब श्रृंखला में हर signature संपादित करना है।
- **नियम दोहराए या भुलाए जाते हैं।** “अंत शुरुआत के बाद होना चाहिए” को एक बार जाँचा जाना चाहिए, जब एक slot बनाया जाता है। ढीले मानों के साथ, हर प्राप्तकर्ता या तो फिर से जाँचता है या भरोसा करता है कि ऊपर किसी ने किया। दोनों बुरे हैं: पहला कोड दोहराता है, दूसरा अमान्य data को उस एक path से आने देता है जो भूल गया।
- **argument की गड़बड़ी compile होती है।** दो `Date` parameters, या दो `string` parameters, बिना किसी type error के बदले जा सकते हैं। शुरुआत और अंत को बदलना ऋणात्मक अवधियाँ और उलटी overlap जाँचें उत्पन्न करता है जो केवल किनारे के मामलों में दिखती हैं।
- **व्यवहार का कोई घर नहीं।** अवधि, overlap, containment, और formatting एक time slot पर स्वाभाविक operations हैं। उन्हें रखने के लिए एक type के बिना, वे utility modules में free functions बन जाते हैं, अक्सर दो बार लिखे गए।
- **यह domain भाषा को छिपाता है।** टीम के लोग “slot” कहते हैं। कोड `startsAt, endsAt, timeZone` कहता है। बेमेल कोड को पढ़ने और चर्चा करने में कठिन बनाता है।

## कारण

- **क्रमिक वृद्धि।** एक function `startsAt` और `endsAt` के साथ शुरू होता है। बाद में कोई एक bug ठीक करने के लिए `timeZone` जोड़ता है। हर कदम छोटा था, और कोई यह देखने के लिए नहीं रुका कि तिकड़ी एक अवधारणा बन गई थी।
- **storage या transport आकारों का प्रतिबिंब।** database पंक्तियाँ और JSON payloads सपाट हैं, इसलिए उन्हें पढ़ने वाला कोड सपाट रहता है, और सपाटता अंदर की ओर फैलती है।
- **signatures की कॉपी और पेस्ट।** एक नया function एक पड़ोसी को कॉपी करके लिखा जाता है, इसकी parameter सूची विरासत में लेते हुए।
- **छोटे types बनाने की अनिच्छा।** कुछ टीमें एक दो-field class को औपचारिकता मानती हैं। TypeScript में, एक inline object type सस्ता लगता है लेकिन शायद ही कभी एक नाम या व्यवहार पाता है, इसलिए यह समस्या ठीक नहीं करता।
- **[प्रिमिटिव ऑब्सेशन](../प्रिमिटिव-ऑब्सेशन/)।** domain अवधारणाओं के लिए built-in types का उपयोग करने की आदत बहु-मान अवधारणाओं को primitives के गुच्छों के रूप में छोड़ती है।

## उदाहरण

एक meeting-room booking सिस्टम शुरुआती समय, अंत समय, और समय क्षेत्र को हर परत से पास करता है।

```typescript
interface Booking {
  roomId: string;
  organizerEmail: string;
  startsAt: Date;
  endsAt: Date;
  timeZone: string;
}

function durationMinutes(startsAt: Date, endsAt: Date): number {
  return (endsAt.getTime() - startsAt.getTime()) / 60_000;
}

function overlaps(aStart: Date, aEnd: Date, bStart: Date, bEnd: Date): boolean {
  return aStart < bEnd && bStart < aEnd;
}

function formatSlot(startsAt: Date, endsAt: Date, timeZone: string): string {
  const fmt = new Intl.DateTimeFormat("en-US", { timeZone, dateStyle: "medium", timeStyle: "short" });
  return `${fmt.format(startsAt)} to ${fmt.format(endsAt)}`;
}

class BookingService {
  constructor(private readonly bookings: Booking[] = []) {}

  book(roomId: string, organizerEmail: string, startsAt: Date, endsAt: Date, timeZone: string): Booking {
    if (endsAt <= startsAt) throw new Error("Booking must end after it starts");
    if (durationMinutes(startsAt, endsAt) > 240) throw new Error("Bookings are limited to 4 hours");
    const clash = this.bookings.find(
      (b) => b.roomId === roomId && overlaps(b.startsAt, b.endsAt, startsAt, endsAt),
    );
    if (clash) throw new Error(`Room is taken ${formatSlot(clash.startsAt, clash.endsAt, clash.timeZone)}`);
    const booking = { roomId, organizerEmail, startsAt, endsAt, timeZone };
    this.bookings.push(booking);
    return booking;
  }
}

// A call site where the order of arguments is easy to get wrong.
const service = new BookingService();
service.book("room-4b", "dana@example.com", new Date("2026-03-02T15:00:00Z"), new Date("2026-03-02T16:00:00Z"), "America/Chicago");
```

`startsAt`, `endsAt`, और `timeZone` पर हटाने का परीक्षण लागू करें: उनमें से कोई भी दूसरों के बिना अधिक अर्थ नहीं रखता। “अंत शुरुआत के बाद” जाँच केवल `book` में रहती है, इसलिए अगली तिमाही में जोड़े गए एक reschedule path को इसे दोहराना याद रखना होगा। और `overlaps` एक पंक्ति में चार तिथियाँ लेता है, एक signature जो व्यावहारिक रूप से एक बदले argument को आमंत्रित करता है।

refactoring [पैरामीटर ऑब्जेक्ट लाएँ](../पैरामीटर-ऑब्जेक्ट-लाएँ/) (या `Booking` पर fields के लिए [क्लास निकालें](../क्लास-निकालें/)) से शुरू होती है, एक `TimeSlot` बनाते हुए। फिर वह कदम आता है जो पूरे अभ्यास का भुगतान करता है: गुच्छे का उपयोग करने वाले व्यवहार को नए type पर ले जाएँ।

```typescript
export class TimeSlot {
  private constructor(
    readonly startsAt: Date,
    readonly endsAt: Date,
    readonly timeZone: string,
  ) {}

  static of(startsAt: Date, endsAt: Date, timeZone: string): TimeSlot {
    if (Number.isNaN(startsAt.getTime()) || Number.isNaN(endsAt.getTime())) throw new Error("Invalid date");
    if (endsAt <= startsAt) throw new Error("A time slot must end after it starts");
    // Throws a RangeError for an unknown IANA time zone name.
    new Intl.DateTimeFormat("en-US", { timeZone });
    return new TimeSlot(new Date(startsAt), new Date(endsAt), timeZone);
  }

  get durationMinutes(): number {
    return (this.endsAt.getTime() - this.startsAt.getTime()) / 60_000;
  }

  overlaps(other: TimeSlot): boolean {
    return this.startsAt < other.endsAt && other.startsAt < this.endsAt;
  }

  format(): string {
    const fmt = new Intl.DateTimeFormat("en-US", {
      timeZone: this.timeZone,
      dateStyle: "medium",
      timeStyle: "short",
    });
    return `${fmt.format(this.startsAt)} to ${fmt.format(this.endsAt)}`;
  }
}

interface Booking {
  roomId: string;
  organizerEmail: string;
  slot: TimeSlot;
}

class BookingService {
  static readonly MAX_MINUTES = 240;

  constructor(private readonly bookings: Booking[] = []) {}

  book(roomId: string, organizerEmail: string, slot: TimeSlot): Booking {
    if (slot.durationMinutes > BookingService.MAX_MINUTES) throw new Error("Bookings are limited to 4 hours");
    const clash = this.bookings.find((b) => b.roomId === roomId && b.slot.overlaps(slot));
    if (clash) throw new Error(`Room is taken ${clash.slot.format()}`);
    const booking = { roomId, organizerEmail, slot };
    this.bookings.push(booking);
    return booking;
  }

  reschedule(booking: Booking, slot: TimeSlot): void {
    // Validity of the slot is already guaranteed by TimeSlot.of.
    booking.slot = slot;
  }
}

// Usage
const service = new BookingService();
const standUp = TimeSlot.of(new Date("2026-03-02T15:00:00Z"), new Date("2026-03-02T15:30:00Z"), "America/Chicago");
const booking = service.book("room-4b", "dana@example.com", standUp);
console.log(booking.slot.format(), booking.slot.durationMinutes); // "Mar 2, 2026, 9:00 AM to Mar 2, 2026, 9:30 AM" 30
```

constructor private है और `TimeSlot.of` validate करता है, इसलिए एक अमान्य slot सिस्टम में कहीं भी मौजूद नहीं हो सकता, और `reschedule` को जाँच मुफ़्त में मिलती है। `overlaps` अब एक अर्थपूर्ण type का एक argument लेता है। अवधि और formatting का एक घर है जिसे लोग खोजेंगे। slot रक्षात्मक रूप से अपनी तिथियों की प्रति बनाता है क्योंकि JavaScript `Date` objects परिवर्तनशील हैं; एक परिवर्तनशील type के `readonly` fields उजागर करना अन्यथा एक caller को validation के बाद एक slot बदलने देगा।

चेतावनी का एक शब्द: अगर आप parameter object प्रस्तुत करने के बाद रुक जाते हैं और कभी इसमें व्यवहार नहीं ले जाते, तो आपने एक data clump को एक [डेटा क्लास](../डेटा-क्लास/) से बदल दिया है। यह अभी भी प्रगति है, क्योंकि signatures छोटे हैं और अवधारणा का एक नाम है, लेकिन अधिकांश मूल्य दूसरे कदम से आता है।

## मददगार रीफ़ैक्टरिंग

- [पैरामीटर ऑब्जेक्ट लाएँ](../पैरामीटर-ऑब्जेक्ट-लाएँ/): parameters के एक आवर्ती समूह को एक अकेले object से बदलें। उन signatures से शुरू करें जो सबसे अधिक बार दिखते हैं।
- [क्लास निकालें](../क्लास-निकालें/): जब गुच्छा एक class के अंदर fields का एक set है, तो उन्हें अपनी class में खींचें और उसका एक reference रखें।
- [पूरा ऑब्जेक्ट बनाए रखें](../पूरा-ऑब्जेक्ट-बनाए-रखें/): एक बार object मौजूद हो, हर call पर इसे फिर से इसके भागों में खोलने के बजाय इसे पूरा पास करें।
- [फ़ंक्शन स्थानांतरित करें](../फ़ंक्शन-स्थानांतरित-करें/): गुच्छे पर काम करने वाले free functions (अवधि, overlap, formatting) को नए type पर ले जाएँ। यहीं smell वास्तव में ठीक होता है।
- [प्रिमिटिव को ऑब्जेक्ट से बदलें](../प्रिमिटिव-को-ऑब्जेक्ट-से-बदलें/): अक्सर उसी pass में उपयोगी, गुच्छे के अलग-अलग सदस्यों जैसे समय क्षेत्र के लिए।

## कब उपयोग करें

ये वे स्थितियाँ हैं जहाँ smell सहना एक उचित विकल्प है।

- मान केवल एक या दो स्थानों पर एक साथ दिखते हैं, और समूह का अपना कोई व्यवहार नहीं है। एक अकेले ड्रॉइंग कॉल को पास किए गए निर्देशांकों की एक जोड़ी को एक क्लास की ज़रूरत नहीं।
- आप एक सिस्टम सीमा पर हैं जो स्वभाव से सपाट है: एसक्यूएल पैरामीटर, सीएसवी कॉलम, या एक बाहरी एपीआई स्कीमा जिसे आप नियंत्रित नहीं करते। एडैप्टर में सपाट आकार रखें, और जैसे ही डेटा आपके डोमेन में प्रवेश करे एक उचित टाइप में बदलें।
- फ़ंक्शन प्रदर्शन-महत्वपूर्ण है और एक तंग लूप में चलता है जहाँ ऑब्जेक्ट आवंटित करना मापने योग्य रूप से मायने रखता है, जैसे बड़े ऐरे पर संख्यात्मक कोड। पहले प्रोफ़ाइल करें; यह शायद ही कभी वास्तविक अड़चन है।
- मान केवल संयोग से एक साथ दिखते हैं। अगर एक को हटाने से बाक़ी अर्थपूर्ण रहते हैं, तो वे एक गुच्छा नहीं हैं, और उन्हें बंडल करना असंबंधित विचारों को जोड़ देगा।

## कब उपयोग न करें

ये वे स्थितियाँ हैं जहाँ आपको smell के साथ जीने के बजाय इसे ठीक करना चाहिए।

- वही समूह तीन या अधिक signatures या classes में दिखता है।
- समूह के लिए validation दोहराया गया है, या कुछ paths पर लापता है।
- एक ही type के मानों को बदलने से एक bug आया है।
- आप helper functions लिखते रहते हैं जो पूरे समूह को arguments के रूप में लेते हैं; वे helpers methods बनना चाहते हैं।
- आप समूह में एक और सदस्य जोड़ने वाले हैं, जिसका मतलब इसे ले जाने वाले हर signature को संपादित करना होगा।

## संबंधित पैटर्न

- [लंबी पैरामीटर सूची](../लंबी-पैरामीटर-सूची/): Data Clumps इसके सबसे सामान्य कारणों में से एक हैं। Long Parameter List एक signature की लंबाई के बारे में है; Data Clumps कई signatures और classes में दोहराए जाने वाले उसी समूह के बारे में है।
- [प्रिमिटिव ऑब्सेशन](../प्रिमिटिव-ऑब्सेशन/): एकल-मान चचेरा भाई। Primitive Obsession एक primitive का उपयोग करता है जहाँ एक domain type होना चाहिए; Data Clumps कई मानों का उपयोग करता है जहाँ एक domain type होना चाहिए। वे अक्सर एक साथ होते हैं।
- [वैल्यू ऑब्जेक्ट](../वैल्यू-ऑब्जेक्ट/): एक गुच्छे का सामान्य गंतव्य: एक अपरिवर्तनीय, validated, मान-द्वारा-समानता type।
- [डेटा क्लास](../डेटा-क्लास/): जो आपको मिलता है अगर आप गुच्छे को बंडल करते हैं लेकिन इसके व्यवहार को बाहर छोड़ते हैं।
- [फ़ीचर एनवी](../फ़ीचर-एनवी/): एक गुच्छे पर काम करने वाले free helper functions एक class से ईर्ष्या करते हैं जो अभी मौजूद नहीं है।
- [पैरामीटर ऑब्जेक्ट लाएँ](../पैरामीटर-ऑब्जेक्ट-लाएँ/), [क्लास निकालें](../क्लास-निकालें/), और [पूरा ऑब्जेक्ट बनाए रखें](../पूरा-ऑब्जेक्ट-बनाए-रखें/): वे refactorings जो इसे हल करती हैं।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, Kent Beck के योगदान के साथ, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018, अध्याय 3, “Bad Smells in Code”। <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, “DataClump”, martinfowler.com। <https://martinfowler.com/bliki/DataClump.html>
- Martin Fowler, “Introduce Parameter Object”, refactoring catalog। <https://refactoring.com/catalog/introduceParameterObject.html>
- Martin Fowler, “Preserve Whole Object”, refactoring catalog। <https://refactoring.com/catalog/preserveWholeObject.html>
- Martin Fowler, “ValueObject”, martinfowler.com। <https://martinfowler.com/bliki/ValueObject.html>
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003। Value Object building block का स्रोत।
- William C. Wake, *Refactoring Workbook*, Addison-Wesley, 2003। <https://www.informit.com/store/refactoring-workbook-9780321109293>
- Wikipedia, “Data clump”। <https://en.wikipedia.org/wiki/Data_clump>
