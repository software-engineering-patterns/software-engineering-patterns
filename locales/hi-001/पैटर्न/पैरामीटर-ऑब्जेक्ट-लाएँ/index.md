---
title: पैरामीटर ऑब्जेक्ट लाएँ
slug: पैरामीटर-ऑब्जेक्ट-लाएँ
category: refactorings
kind: refactoring
summary: parameters के एक समूह को जो हमेशा एक साथ यात्रा करते हैं एक अकेले object से बदलें, फिर उस object को वह व्यवहार दें जो समूह से संबंधित है।
aliases:
  - पैरामीटर ऑब्जेक्ट प्रस्तुत करें
  - पैरामीटर ऑब्जेक्ट
  - Introduce Parameter Object
tags:
  - refactoring
  - functions
  - parameters
  - value-objects
related:
  - पूरा-ऑब्जेक्ट-बनाए-रखें
  - डेटा-क्लम्प्स
  - लंबी-पैरामीटर-सूची
  - फ़ंक्शन-डिक्लेरेशन-बदलें
  - प्रिमिटिव-को-ऑब्जेक्ट-से-बदलें
  - वैल्यू-ऑब्जेक्ट
  - फ़ंक्शन-को-क्लास-में-मिलाएँ
  - क्लास-निकालें
---
# पैरामीटर ऑब्जेक्ट लाएँ

## सारांश

Introduce Parameter Object [parameters](https://en.wikipedia.org/wiki/Parameter_(computer_programming)) का एक समूह लेता है जो बार-बार एक साथ दिखते हैं, जैसे एक आरंभ तिथि और एक अंतिम तिथि, या एक राशि और एक currency, और उन्हें एक object से बदलता है। तत्काल लाभ एक छोटा, ग़लत उपयोग करने में कठिन signature है। बड़ा लाभ बाद में आता है: एक बार समूह का एक नाम और एक type हो, आपके पास उस तर्क के लिए एक घर है जो उन मानों को लेने वाले हर function में बिखरा था, और वह घर अक्सर एक वास्तविक domain अवधारणा में बढ़ता है।

## प्रेरणा

कुछ मान केवल एक साथ अर्थपूर्ण हैं। एक booking का अलगाव में एक “आरंभ” नहीं होता; इसका एक ठहराव होता है जो एक तिथि से दूसरी तक चलता है। एक कीमत केवल एक संख्या नहीं है; यह एक currency में एक संख्या है। जब कोड इन मानों को अलग arguments के रूप में पास करता है, तो तीन समस्याएँ घुस आती हैं।

पहला, signatures लंबे और दोहरावदार हो जाते हैं। एक ठहराव से निपटने वाला हर function `from: Date, to: Date` लेता है, और हर caller को क्रम याद रखना होता है। एक ही type के दो आसन्न parameters उन्हें बदलने का एक निमंत्रण हैं, और type checker आपकी मदद नहीं कर सकता क्योंकि दोनों `Date` हैं।

दूसरा, समूह के बारे में नियम दोहराए जाते हैं या लापता हैं। क्या अंतिम तिथि समावेशी है? क्या आरंभ अंत के बाद हो सकता है? हर function उन प्रश्नों का उत्तर अपने आप देता है, आमतौर पर उनका बिल्कुल उत्तर न देकर।

तीसरा, अवधारणा अदृश्य रहती है। कोई codebase में “stay” नहीं खोज सकता क्योंकि यह एक चीज़ के रूप में मौजूद नहीं है। यह केवल दो तिथियों को एक दूसरे के बगल में रखने की आदत में रहती है।

Fowler मानों के इस गुच्छे को एक [डेटा क्लम्प्स](../डेटा-क्लम्प्स/) कहते हैं: वही तीन या चार items fields और parameter सूचियों में एक साथ दिखते हैं। उनका परीक्षण मानों में से एक को हटाना और पूछना है कि क्या अन्य अभी भी अपने आप अर्थपूर्ण हैं। अगर नहीं, तो वे एक object होना चाहते हैं। एक [लंबी पैरामीटर सूची](../लंबी-पैरामीटर-सूची/) दूसरा सामान्य ट्रिगर है। आधे parameters को एक object में समूहित करना अक्सर function जो करता है उसे बदले बिना एक सूची को छोटा करने का सबसे सस्ता तरीका है।

refactoring दो बार लाभ देती है। पहला लाभ यांत्रिक है: कम arguments, नामित fields, कोई और क्रम ग़लतियाँ नहीं। दूसरा design है: एक बार `DateRange` मौजूद हो, “क्या इस range में वह तिथि है?” और “यह कितनी रातें हैं?” जैसे functions इस पर चले जाते हैं, और callers फिर से सरल हो जाते हैं। Fowler बताते हैं कि यह दूसरा कदम वह है जहाँ वास्तविक मूल्य है। एक parameter object जो केवल fields को बंडल करता है एक शुरुआत है; एक जो उन fields के आसपास के व्यवहार को इकट्ठा करता है बदलता है कि कोड कैसे व्यवस्थित है।

## प्रक्रिया

ये *Refactoring* के दूसरे संस्करण से चरण हैं, TypeScript के लिए अनुकूलित। हर एक के बाद परीक्षण चलाएँ।

1. **एक उपयुक्त संरचना बनाएँ अगर एक पहले से मौजूद नहीं है।** एक class, या कम से कम एक readonly interface पसंद करें, ताकि आपके पास बाद में व्यवहार के लिए एक स्थान हो। इसे अपरिवर्तनीय बनाएँ: एक [वैल्यू ऑब्जेक्ट](../वैल्यू-ऑब्जेक्ट/) सामग्री से तुलना करता है और callers के बीच सुरक्षित रूप से साझा किया जा सकता है।
2. **परीक्षण चलाएँ।** अभी कुछ भी नए type का उपयोग नहीं करता, इसलिए यह केवल जाँचता है कि यह compile होता है।
3. **नए type का एक parameter जोड़ें** function में [फ़ंक्शन डिक्लेरेशन बदलें](../फ़ंक्शन-डिक्लेरेशन-बदलें/) का उपयोग करके। अभी के लिए पुराने parameters रखें। अगर function के कई callers हैं, तो migration रूप का उपयोग करें: नए signature के साथ एक नया function बनाएँ और पुराने को इसे प्रत्यायोजित करवाएँ।
4. **परीक्षण चलाएँ।**
5. **हर caller को नई संरचना का एक instance पास करने के लिए update करें।** यह एक बार में एक caller करें, हर एक के बाद परीक्षण चलाते हुए।
6. **body के अंदर एक मूल parameter के हर उपयोग को नए object के संबंधित तत्व से बदलें।** फिर मूल parameter हटाएँ। हर निष्कासन के बाद परीक्षण करें।
7. **ले जाने के लिए व्यवहार खोजें।** function में, या इसके callers में, कोई भी तर्क जो केवल समूहित मानों पर काम करता है नई class पर [फ़ंक्शन स्थानांतरित करें](../फ़ंक्शन-स्थानांतरित-करें/) के लिए एक उम्मीदवार है। यह वह कदम है जो fields के एक थैले को एक अवधारणा में बदलता है।

TypeScript में, चरण 3 कई भाषाओं से आसान है: आप एक वैकल्पिक parameter जोड़ सकते हैं, callers को migrate कर सकते हैं, फिर इसे आवश्यक बना सकते हैं। “Convert parameters to destructured object” refactoring का समर्थन करने वाले एक editor के साथ (Visual Studio Code TypeScript के लिए यह प्रदान करता है), चरण 3 से 6 को आंशिक रूप से स्वचालित किया जा सकता है, हालाँकि tool एक नामित class के बजाय एक अनाम object type उत्पन्न करता है। आपको अभी भी इसे नाम देना होगा।

## उदाहरण

एक छोटा hotel सिस्टम bookings के बारे में तीन प्रश्नों का उत्तर देता है: कौन सी bookings एक अवधि में आती हैं, क्या एक कमरा ख़ाली है, और एक अवधि ने कितना राजस्व कमाया। हर function अवधि को दो अलग तिथियों के रूप में लेता है।

```typescript
interface Booking {
  id: string;
  roomId: string;
  checkIn: Date;
  checkOut: Date;
  nightlyRateCents: number;
}

const DAY_MS = 24 * 60 * 60 * 1000;

export function bookingsBetween(bookings: readonly Booking[], from: Date, to: Date): Booking[] {
  return bookings.filter((b) => b.checkIn < to && b.checkOut > from);
}

export function isRoomFree(bookings: readonly Booking[], roomId: string, from: Date, to: Date): boolean {
  return !bookings.some((b) => b.roomId === roomId && b.checkIn < to && b.checkOut > from);
}

export function revenueBetween(bookings: readonly Booking[], from: Date, to: Date): number {
  let total = 0;
  for (const b of bookingsBetween(bookings, from, to)) {
    const start = Math.max(b.checkIn.getTime(), from.getTime());
    const end = Math.min(b.checkOut.getTime(), to.getTime());
    total += Math.round((end - start) / DAY_MS) * b.nightlyRateCents;
  }
  return total;
}

// Somewhere in a controller: the arguments are in the wrong order, and it compiles.
const free = isRoomFree(allBookings, "R-204", requestedCheckOut, requestedCheckIn);
```

ओवरलैप परीक्षण `checkIn < to && checkOut > from` दो बार दिखता है, clipping तर्क केवल `revenueBetween` के अंदर रहता है, और कुछ भी एक caller को आरंभ से पहले अंत पास करने से नहीं रोकता।

**चरण 1: संरचना बनाएँ।** इसे एक छोटी अपरिवर्तनीय class बनाएँ, और उस एक नियम को लागू करें जिस पर हर caller बिना कहे निर्भर था।

```typescript
export class DateRange {
  constructor(
    readonly start: Date,
    readonly end: Date,
  ) {
    if (end.getTime() <= start.getTime()) {
      throw new RangeError(`DateRange end (${end.toISOString()}) must be after start (${start.toISOString()})`);
    }
  }
}
```

**चरण 3 से 6: signatures बदलें।** एक `DateRange` parameter जोड़ें, callers को migrate करें, फिर `from` और `to` हटाएँ। कम callers के साथ, आप इसे प्रति function एक चाल में कर सकते हैं।

```typescript
export function bookingsBetween(bookings: readonly Booking[], period: DateRange): Booking[] {
  return bookings.filter((b) => b.checkIn < period.end && b.checkOut > period.start);
}
```

**चरण 7: व्यवहार को नई class पर ले जाएँ।** ओवरलैप परीक्षण और clipping गणना केवल ranges पर काम करती हैं। वे `DateRange` पर होनी चाहिए, और एक booking का अपना ठहराव भी एक range है।

```typescript
export class DateRange {
  constructor(
    readonly start: Date,
    readonly end: Date,
  ) {
    if (end.getTime() <= start.getTime()) {
      throw new RangeError(`DateRange end (${end.toISOString()}) must be after start (${start.toISOString()})`);
    }
  }

  overlaps(other: DateRange): boolean {
    return this.start < other.end && this.end > other.start;
  }

  intersection(other: DateRange): DateRange | undefined {
    if (!this.overlaps(other)) return undefined;
    const start = new Date(Math.max(this.start.getTime(), other.start.getTime()));
    const end = new Date(Math.min(this.end.getTime(), other.end.getTime()));
    return new DateRange(start, end);
  }

  get nights(): number {
    return Math.round((this.end.getTime() - this.start.getTime()) / DAY_MS);
  }
}

interface Booking {
  id: string;
  roomId: string;
  stay: DateRange;
  nightlyRateCents: number;
}

export function bookingsBetween(bookings: readonly Booking[], period: DateRange): Booking[] {
  return bookings.filter((b) => b.stay.overlaps(period));
}

export function isRoomFree(bookings: readonly Booking[], roomId: string, period: DateRange): boolean {
  return !bookings.some((b) => b.roomId === roomId && b.stay.overlaps(period));
}

export function revenueBetween(bookings: readonly Booking[], period: DateRange): number {
  return bookings.reduce((total, b) => {
    const billed = b.stay.intersection(period);
    return billed ? total + billed.nights * b.nightlyRateCents : total;
  }, 0);
}
```

उपयोग अब domain शब्दों में पढ़ता है, और बदले-arguments bug एक चुपचाप ग़लत उत्तर के बजाय सीमा पर एक `RangeError` बन जाता है:

```typescript
const requested = new DateRange(new Date("2026-07-03"), new Date("2026-07-06"));

if (isRoomFree(allBookings, "R-204", requested)) {
  console.log(`Room R-204 is free for ${requested.nights} nights`);
}

const julyRevenue = revenueBetween(
  allBookings,
  new DateRange(new Date("2026-07-01"), new Date("2026-08-01")),
);
```

`Booking` को दो तिथियों के बजाय एक `stay: DateRange` रखने के लिए बदलना एक अलग कदम था (field स्तर पर [प्रिमिटिव को ऑब्जेक्ट से बदलें](../प्रिमिटिव-को-ऑब्जेक्ट-से-बदलें/) का एक अनुप्रयोग)। आपको इसे एक ही समय पर करने की ज़रूरत नहीं है, लेकिन एक बार parameter object मौजूद हो, आपकी data संरचनाओं में वही गुच्छा आमतौर पर अगली चीज़ है जिस पर आप ध्यान देते हैं।

ध्यान दें कि अब क्या संभव है। `DateRange` का अपने आप unit test किया जा सकता है, एक के बाद एक bookings (अगले check-in के उसी दिन checkout) जैसे किनारे के मामलों के साथ जो पहले तीन functions में फैले थे। एक भविष्य के नियम, जैसे “ranges hotel के स्थानीय time zone में हैं”, के पास रहने के लिए एक स्थान है।

## कब उपयोग करें

- **जब वही दो से चार पैरामीटर कई फ़ंक्शनों में एक साथ दिखते हैं।** रेंज (`start`, `end`), निर्देशांक (`latitude`, `longitude`), धन (`amount`, `currency`), और पेजिनेशन (`offset`, `limit`) क्लासिक मामले हैं।
- **जब कॉलर्स एक ही टाइप के आसन्न पैरामीटर बदल सकते हैं।** एक नामित ऑब्जेक्ट क्रम को बग के स्रोत के रूप में हटाता है, और एक कंस्ट्रक्टर मानों के बीच संबंध को मान्य कर सकता है।
- **जब समूह के बारे में वही नियम कई स्थानों पर लिखा है।** फ़ंक्शनों में दोहराई गई ओवरलैप जाँचें, दूरी गणनाएँ, या मुद्रा रूपांतरण एक घर चाहते हैं।
- **जब आप एक [लंबी पैरामीटर सूची](../लंबी-पैरामीटर-सूची/) को छोटा कर रहे हैं** और कुछ पैरामीटर एक स्वाभाविक समूह बनाते हैं। उन्हें समूहित करें; असंबंधित को सादे आर्गुमेंट के रूप में छोड़ें।
- **एक समृद्ध मॉडल की ओर पहले कदम के रूप में।** एक पैरामीटर ऑब्जेक्ट अक्सर वह है जिससे एक लापता डोमेन अवधारणा (एक `Stay`, एक `Money`, एक `Coordinate`) को पहली बार एक नाम मिलता है।

## कब उपयोग न करें

- **जब caller के पास पहले से एक object है जिसमें मान हैं।** अगर आप `order.customerId` और `order.region` को एक `order` से केवल उन्हें पास करने के लिए निकाल रहे हैं, तो [पूरा ऑब्जेक्ट बनाए रखें](../पूरा-ऑब्जेक्ट-बनाए-रखें/) का उपयोग करें और एक नया type गढ़ने के बजाय order पास करें।
- **जब parameters असंबंधित हैं।** `userId`, `retryCount`, और `locale` को एक `ProcessArgs` object में लपेटना एक लंबी सूची को सुसंगत बनाए बिना छिपाता है। अगर आप object को एक domain नाम नहीं दे सकते, तो यह शायद एक अवधारणा नहीं है। इसके बजाय function को विभाजित करने पर विचार करें।
- **जब समूहन केवल एक call site के लिए एक सुविधा है।** तीन parameters वाला एक अकेला function जो कहीं और एक साथ नहीं दिखते उसे एक नए type की ज़रूरत नहीं है।
- **जब आप वास्तव में configuration के लिए नामित arguments चाहते हैं।** defaults के साथ एक inline options object (`{ timeoutMs, retries }`) वैकल्पिक settings के लिए एक उचित TypeScript मुहावरा है। यह एक calling परिपाटी है, यह refactoring नहीं: यह एक domain अवधारणा को पकड़ने या व्यवहार को आकर्षित करने का प्रयास नहीं करता।
- **एक hot path पर जहाँ allocation मापने योग्य रूप से मायने रखता है।** प्रति call एक छोटा object बनाना आधुनिक JavaScript engines में लगभग हमेशा सस्ता है, लेकिन लाखों बिंदुओं को process करने वाले एक तंग संख्यात्मक loop में, निर्देशांकों को objects में लपेटने से पहले मापें।
- **एक स्थिर सार्वजनिक API के पार जिसे आप बदल नहीं सकते।** Change Function Declaration के migration रूप का उपयोग करें, पुराने signature को एक deprecated wrapper के रूप में रखें, या API को अकेला छोड़ें और object को केवल आंतरिक रूप से प्रस्तुत करें।

## संबंधित पैटर्न

- [पूरा ऑब्जेक्ट बनाए रखें](../पूरा-ऑब्जेक्ट-बनाए-रखें/): भाई-बहन refactoring जब समूह पहले से एक object के रूप में मौजूद है; एक नया बनाने के बजाय उस object को पास करें।
- [डेटा क्लम्प्स](../डेटा-क्लम्प्स/): वह code smell जिसका यह refactoring सबसे सीधे इलाज करती है।
- [लंबी पैरामीटर सूची](../लंबी-पैरामीटर-सूची/): एक बार-बार का लक्षण जिसे एक parameter object छोटा करता है।
- [फ़ंक्शन डिक्लेरेशन बदलें](../फ़ंक्शन-डिक्लेरेशन-बदलें/): parameters को नए object से बदलने के लिए उपयोग किया जाने वाला यांत्रिक कदम।
- [प्रिमिटिव को ऑब्जेक्ट से बदलें](../प्रिमिटिव-को-ऑब्जेक्ट-से-बदलें/): parameters के एक समूह के बजाय एक अकेले मान या एक field पर लागू वही विचार।
- [वैल्यू ऑब्जेक्ट](../वैल्यू-ऑब्जेक्ट/): वह design जो एक अच्छा parameter object आमतौर पर बनता है: अपरिवर्तनीय, सामग्री से तुलना किया गया, अपने नियम ले जाता।
- [फ़ंक्शन को क्लास में मिलाएँ](../फ़ंक्शन-को-क्लास-में-मिलाएँ/): जब एक parameter object साझा करने वाले functions एक परिवार बनाते हैं, तो उन्हें इसके चारों ओर बनी एक class पर ले जाएँ।
- [क्लास निकालें](../क्लास-निकालें/): field-स्तरीय समकक्ष, तब उपयोग किया जाता है जब वही गुच्छा parameter सूचियों के बजाय एक class के अंदर रहता है।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018। अध्याय 6 Introduce Parameter Object को कवर करता है, प्रक्रिया और एक तापमान range के उदाहरण के साथ। <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, “Introduce Parameter Object”, Refactoring catalog, refactoring.com। <https://refactoring.com/catalog/introduceParameterObject.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, पहला संस्करण (Kent Beck, John Brant, William Opdyke, और Don Roberts के साथ), Addison-Wesley, 1999। मूल प्रविष्टि, Java उदाहरणों के साथ।
- Martin Fowler, “DataClump”, martinfowler.com। वह smell जो सबसे अधिक बार इस refactoring की ओर ले जाती है। <https://martinfowler.com/bliki/DataClump.html>
- Martin Fowler, “ValueObject”, martinfowler.com। जिसमें एक parameter object बढ़ने की प्रवृत्ति रखता है। <https://martinfowler.com/bliki/ValueObject.html>
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003। value objects और अंतर्निहित अवधारणाओं को स्पष्ट बनाने की चर्चा।
- Joshua Bloch, *Effective Java*, तीसरा संस्करण, Addison-Wesley, 2018। Item 51, “Design method signatures carefully”, लंबी parameter सूचियों को छोटा करने के लिए helper classes की सिफ़ारिश करता है।
- Wikipedia, “Data clump”। <https://en.wikipedia.org/wiki/Data_clump>
