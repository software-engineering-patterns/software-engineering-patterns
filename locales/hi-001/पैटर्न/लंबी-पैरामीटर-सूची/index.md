---
title: लंबी पैरामीटर सूची
slug: लंबी-पैरामीटर-सूची
category: code-smells
kind: code-smell
summary: एक function जो इतने सारे parameters लेता है कि call sites पढ़ने में कठिन, ग़लत करने में आसान, और बदलने में दर्दनाक हैं।
aliases:
  - लंबी पैरामीटर सूची
  - बहुत अधिक पैरामीटर
  - Long Parameter List
  - Too Many Parameters
tags:
  - readability
  - refactoring
  - api-design
  - maintainability
related:
  - पैरामीटर-ऑब्जेक्ट-लाएँ
  - पूरा-ऑब्जेक्ट-बनाए-रखें
  - पैरामीटर-को-क्वेरी-से-बदलें
  - फ़्लैग-आर्गुमेंट-हटाएँ
  - डेटा-क्लम्प्स
  - फ़्लैग-आर्गुमेंट
  - प्रिमिटिव-ऑब्सेशन
  - फ़ंक्शन-को-क्लास-में-मिलाएँ
---
# लंबी पैरामीटर सूची

## सारांश

एक Long Parameter List इतने सारे parameters वाला एक function signature है कि आप एक call पढ़कर नहीं जान सकते कि हर argument का क्या मतलब है। callers को स्थितियाँ गिननी पड़ती हैं, एक ही type के मानों को बदलना आसान है, और हर नया विकल्प हर call site में बदलाव के लिए मजबूर करता है। *Refactoring* में, Fowler और Beck नोट करते हैं कि प्रारंभिक programming सलाह ने लोगों को [global variables](https://en.wikipedia.org/wiki/Global_variable) से बचने के लिए सब कुछ parameters के रूप में पास करने को कहा, जो सही था, लेकिन लंबी सूचियाँ अपने तरीके से भ्रामक निकलीं। इलाज आमतौर पर parameters के बीच छिपी अवधारणाओं को खोजना और उन्हें नाम देना है।

## लक्षण

- पाँच या अधिक स्थितिगत arguments वाले call sites, विशेष रूप से एक ही type के क्रम: `schedule("p_19", "dr_4", start, end, "America/Chicago", "loc_2", false, true, 30, "")`।
- argument सूचियों में boolean और `null` literals, जिनका अर्थ आप केवल signature से जान सकते हैं।
- parameters का वही समूह (`start`, `end`, `timeZone`) कई signatures में एक साथ दिखता है। वह समूह एक [डेटा क्लम्प्स](../डेटा-क्लम्प्स/) है।
- parameters कई परतों से अछूते पास किए जाते हैं, केवल call stack में गहरे एक function द्वारा उपयोग किए जाने के लिए (“tramp data”)।
- parameters जिन्हें function स्वयं पहले से प्राप्त किसी अन्य argument से गणना कर सकता है।
- एक नया विकल्प जोड़ने का मतलब एक दर्जन call sites संपादित करना है, जिनमें से अधिकांश default पास करते हैं।
- linters शिकायत करते हैं, उदाहरण के लिए ESLint का `max-params` नियम।

## यह नुकसानदेह क्यों है

- **बदले arguments compile होते हैं।** `bookAppointment(patientId, providerId, ...)` और `bookAppointment(providerId, patientId, ...)` दोनों type-सही हैं जब दोनों IDs strings हैं। bug production में दिखता है, एक मरीज़ को एक डॉक्टर के रूप में book करते हुए।
- **call sites अपठनीय हैं।** `true, false, 30, null` पाठक को कुछ नहीं बताता। उन्हें signature खोलकर गिनना पड़ता है।
- **बदलाव बाहर की ओर लहराता है।** एक parameter जोड़ना, हटाना, या फिर से क्रमित करना हर caller को छूता है। एक प्रकाशित API में, यह एक breaking बदलाव है।
- **छिपी अवधारणाएँ।** parameters जो हमेशा एक साथ यात्रा करते हैं एक अवधारणा (एक time slot, एक धन राशि, एक पता) को दर्शाते हैं जिसका कोई नाम और कोई घर नहीं है। उस अवधारणा के लिए validation और व्यवहार बिखर जाते हैं।
- **बहुत अधिक करने वाले function का संकेत।** एक function जिसे दस inputs चाहिए अक्सर कई निर्णय लेता है जो कहीं और होने चाहिए। विशेष रूप से flags का मतलब है कि function इस पर निर्भर करते हुए अलग काम करता है कि कौन इसे call करता है।
- **परीक्षण संयोजन।** हर स्वतंत्र parameter उन मामलों को गुणा करता है जिनके बारे में आपको सोचना है, और अधिकांश संयोजनों का कभी परीक्षण नहीं होता।

जिस [arity](https://en.wikipedia.org/wiki/Arity) पर एक सूची “लंबी” बनती है वह एक निर्णय का विषय है। Robert C. Martin की *Clean Code* आदर्श के रूप में शून्य से दो parameters के पक्ष में तर्क देती है और तीन से अधिक को विशेष औचित्य की ज़रूरत वाला मानती है; कई टीमें चार या पाँच की एक lint सीमा set करती हैं। गिनती इससे कम मायने रखती है कि क्या एक पाठक कुछ भी देखे बिना एक call समझ सकता है।

## कारण

- **वैश्विक data से बचना।** सब कुछ स्पष्ट रूप से पास करना [ग्लोबल डेटा](../ग्लोबल-डेटा/) के प्रति एक स्वस्थ प्रतिक्रिया है, बहुत आगे ले जाई गई।
- **क्रमिक वृद्धि।** हर नई आवश्यकता एक वैकल्पिक parameter जोड़ती है। कोई एक बदलाव बुरा नहीं दिखता।
- **निकाले गए functions।** जब आप एक [लंबा फ़ंक्शन](../लंबा-फ़ंक्शन/) पर [फ़ंक्शन निकालें](../फ़ंक्शन-निकालें/) लागू करते हैं, निकाले गए कोड द्वारा पढ़ा गया हर local एक parameter बन जाता है।
- **शाब्दिक रूप से लिया गया decoupling।** एक function को object के type पर निर्भर होने से बचने के लिए एक object के बजाय अलग-अलग fields दिए जाते हैं, भले ही हर caller के पास object हाथ में हो।
- **हर जगह primitive types।** `TimeSlot` या `Money` जैसे छोटे types के बिना, हर अवधारणा को कई primitive parameters में फैलाना पड़ता है ([प्रिमिटिव ऑब्सेशन](../प्रिमिटिव-ऑब्सेशन/) देखें)।
- **व्यवहार switches।** कई थोड़े अलग उद्देश्यों के लिए एक function का पुन: उपयोग करने के लिए जोड़े गए flags।

## उदाहरण

एक clinic scheduling सर्विस में appointments book करने के लिए एक function है। यह चार parameters से शुरू हुआ। अब इसमें ग्यारह हैं।

```typescript
export async function bookAppointment(
  patientId: string,
  providerId: string,
  startsAt: Date,
  endsAt: Date,
  timeZone: string,
  locationId: string | null,
  isTelehealth: boolean,
  sendReminder: boolean,
  reminderMinutesBefore: number,
  notes: string,
  patientEmail: string,
): Promise<Appointment> {
  // ...
}

// A call site in the front-desk API handler.
await bookAppointment(
  body.patientId, body.providerId, new Date(body.start), new Date(body.end),
  clinic.timeZone, null, true, true, 30, "", patient.email,
);
```

उस signature में कई अलग समस्याएँ छिपी हैं:

- `startsAt`, `endsAt`, और `timeZone` हमेशा एक साथ यात्रा करते हैं, और हर function जो उन्हें प्राप्त करता है फिर से जाँचता है कि शुरुआत अंत से पहले है। वे एक अवधारणा हैं: एक time slot।
- `locationId` और `isTelehealth` एक अवैध संयोजन के साथ एक विकल्प encode करते हैं: बिना location के एक व्यक्तिगत visit, या एक location के साथ एक telehealth visit।
- `sendReminder` और `reminderMinutesBefore` एक और जोड़ी है जहाँ एक मान दूसरे के बिना अर्थहीन है।
- `patientEmail` को `patientId` से देखा जा सकता है; इसे पास करना दोनों को असहमत होने देता है।

यहाँ slot के लिए [पैरामीटर ऑब्जेक्ट लाएँ](../पैरामीटर-ऑब्जेक्ट-लाएँ/), visit mode के लिए एक discriminated union ([अमान्य स्टेट को अभिव्यक्त न होने दें](../अमान्य-स्टेट-को-अभिव्यक्त-न-होने-दें/) देखें), flag जोड़ी के स्थान पर एक वैकल्पिक reminder setting, और email के लिए [पैरामीटर को क्वेरी से बदलें](../पैरामीटर-को-क्वेरी-से-बदलें/) लागू करने का परिणाम है।

```typescript
export class TimeSlot {
  private constructor(
    readonly startsAt: Date,
    readonly endsAt: Date,
    readonly timeZone: string,
  ) {}

  static of(startsAt: Date, endsAt: Date, timeZone: string): TimeSlot {
    if (endsAt <= startsAt) throw new RangeError("Slot must end after it starts");
    return new TimeSlot(startsAt, endsAt, timeZone);
  }

  get durationMinutes(): number {
    return (this.endsAt.getTime() - this.startsAt.getTime()) / 60_000;
  }
}

export type VisitMode =
  | { kind: "in-person"; locationId: string }
  | { kind: "telehealth" };

export interface BookingRequest {
  patientId: string;
  providerId: string;
  slot: TimeSlot;
  mode: VisitMode;
  reminder?: { minutesBefore: number };
  notes?: string;
}

export async function bookAppointment(request: BookingRequest, deps: BookingDeps): Promise<Appointment> {
  const patient = await deps.patients.get(request.patientId);
  const appointment = await deps.appointments.create({ ...request, notes: request.notes ?? "" });
  if (request.reminder) {
    await deps.reminders.schedule(patient.email, request.slot.startsAt, request.reminder.minutesBefore);
  }
  return appointment;
}

// The call site now says what it means.
await bookAppointment(
  {
    patientId: body.patientId,
    providerId: body.providerId,
    slot: TimeSlot.of(new Date(body.start), new Date(body.end), clinic.timeZone),
    mode: { kind: "telehealth" },
    reminder: { minutesBefore: 30 },
  },
  deps,
);
```

नामित fields बदले IDs को बहुत कम संभावित बनाते हैं, और असंभव संयोजन चले गए हैं। `TimeSlot` अब अपने validation के लिए और `durationMinutes` जैसे व्यवहार के लिए एक घर के साथ एक [वैल्यू ऑब्जेक्ट](../वैल्यू-ऑब्जेक्ट/) है, और अन्य functions जो वही तीन मान लेते थे एक `TimeSlot` भी ले सकते हैं। बदले IDs के विरुद्ध और भी मज़बूत सुरक्षा के लिए, एक [ब्रांडेड टाइप](../ब्रांडेड-टाइप/) का उपयोग करें ताकि `PatientId` और `ProviderId` अलग types हों।

`deps` argument एक शब्द का हक़दार है। repositories जैसी निर्भरताएँ अनुरोध data से अलग प्रकार का input हैं। उन्हें एक object में रखना, या [डिपेंडेंसी इंजेक्शन](../डिपेंडेंसी-इंजेक्शन/) के ज़रिए एक class constructor में, उन्हें business parameters से बाहर रखता है। [फ़ंक्शन को क्लास में मिलाएँ](../फ़ंक्शन-को-क्लास-में-मिलाएँ/) यह करता है जब कई functions वही निर्भरताएँ साझा करते हैं।

## मददगार रीफ़ैक्टरिंग

- [पैरामीटर ऑब्जेक्ट लाएँ](../पैरामीटर-ऑब्जेक्ट-लाएँ/): एक साथ यात्रा करने वाले parameters के एक समूह को एक object से बदलें। अक्सर एक नए domain type की शुरुआत।
- [पूरा ऑब्जेक्ट बनाए रखें](../पूरा-ऑब्जेक्ट-बनाए-रखें/): जब आप एक object से कई मान केवल उन्हें पास करने के लिए निकालते हैं, तो इसके बजाय object पास करें।
- [पैरामीटर को क्वेरी से बदलें](../पैरामीटर-को-क्वेरी-से-बदलें/): एक parameter हटाएँ जिसे function किसी अन्य parameter से व्युत्पन्न कर सकता है या स्वयं देख सकता है। इसका उलटा, [क्वेरी को पैरामीटर से बदलें](../क्वेरी-को-पैरामीटर-से-बदलें/), तब सही है जब lookup एक अवांछित निर्भरता जोड़ेगा।
- [फ़्लैग आर्गुमेंट हटाएँ](../फ़्लैग-आर्गुमेंट-हटाएँ/): व्यवहार चुनने वाले एक boolean को अलग, स्पष्ट रूप से नामित functions से बदलें।
- [फ़ंक्शन को क्लास में मिलाएँ](../फ़ंक्शन-को-क्लास-में-मिलाएँ/): जब कई functions वही parameters साझा करते हैं, तो उन parameters को एक class के fields बनाएँ।
- [प्रिमिटिव को ऑब्जेक्ट से बदलें](../प्रिमिटिव-को-ऑब्जेक्ट-से-बदलें/): संबंधित primitives को एक अर्थपूर्ण type में बदलें।

TypeScript और JavaScript में, नामित properties वाला एक अकेला options object लंबी स्थितिगत सूचियों के लिए मुहावरेदार प्रतिस्थापन है। अगर आप स्थानीय नाम पसंद करते हैं तो इसे signature में destructure करें (`function f({ slot, mode }: BookingRequest)`)।

## कब उपयोग करें

एक लंबी सूची सहना उचित है जब:

- पैरामीटर वास्तव में स्वतंत्र हैं और कोई स्वाभाविक समूहीकरण नहीं है। उन्हें “पैराम्स” नामक एक ऑब्जेक्ट में ज़बरदस्ती डालना केवल एक टाइप जोड़ता है जिसका कोई अर्थ नहीं।
- आप जानबूझकर चाहते हैं कि एक फ़ंक्शन एक बड़े ऑब्जेक्ट पर निर्भर न हो, दो मॉड्यूल को अलग रखने के लिए। तीन फ़ील्ड पास करना एक उपयोगिता मॉड्यूल को आपके डोमेन मॉडल से जोड़ने से बेहतर है।
- फ़ंक्शन एक प्रसिद्ध गणितीय या बाहरी सिग्नेचर को प्रतिबिंबित करता है, जैसे `clamp(value, min, max)` या एक प्रोटोकॉल संदेश से मेल खाता कंस्ट्रक्टर।
- यह एक स्थान पर उपयोग किया जाने वाला एक निजी सहायक है, और कॉल साइट परिभाषा के ठीक बगल में है।
- भाषा या फ़्रेमवर्क सिग्नेचर थोपता है, जैसे एक निश्चित आकार वाला कॉलबैक।

## कब उपयोग न करें

सूची को सिकोड़ें जब:

- दो या अधिक आसन्न parameters का एक ही type है और उन्हें चुपचाप बदला जा सकता है।
- call sites में ख़ाली `true`, `false`, `null`, या संख्यात्मक literals हैं।
- parameters का वही समूह कई functions में दिखता है।
- function एक सार्वजनिक या व्यापक रूप से उपयोग किए गए API का हिस्सा है, जहाँ सूची में हर भविष्य का बदलाव एक breaking बदलाव है।
- कुछ parameters केवल दूसरों के साथ संयोजन में मान्य हैं, या कुछ संयोजन अवैध हैं।
- आप एक और parameter जोड़ने वाले हैं।

## संबंधित पैटर्न

- [डेटा क्लम्प्स](../डेटा-क्लम्प्स/): मानों के आवर्ती समूह जो आमतौर पर लंबी parameter सूचियों के भागों के रूप में दिखते हैं।
- [फ़्लैग आर्गुमेंट](../फ़्लैग-आर्गुमेंट/): व्यवहार चुनने वाला एक boolean parameter; लंबी सूचियों का एक सामान्य सदस्य।
- [प्रिमिटिव ऑब्सेशन](../प्रिमिटिव-ऑब्सेशन/): कारण कि अवधारणाएँ कई primitive parameters में फैली हैं।
- [ग्लोबल डेटा](../ग्लोबल-डेटा/): विपरीत चरम; लंबी parameter सूचियाँ अक्सर इससे बचने का परिणाम होती हैं।
- [लंबा फ़ंक्शन](../लंबा-फ़ंक्शन/): एक लंबे function से functions निकालना यांत्रिक रूप से किए जाने पर लंबी parameter सूचियाँ बना सकता है।
- [वैल्यू ऑब्जेक्ट](../वैल्यू-ऑब्जेक्ट/): जो एक अच्छा parameter object आमतौर पर बनता है।
- [बिल्डर](../बिल्डर/): कई वैकल्पिक भागों वाले objects बनाने का एक विकल्प, जब एक options object पर्याप्त न हो।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018, अध्याय 3, “Bad Smells in Code” (Kent Beck के साथ लिखा)। <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, “Introduce Parameter Object”, refactoring catalog। <https://refactoring.com/catalog/introduceParameterObject.html>
- Martin Fowler, “ValueObject”, martinfowler.com। <https://martinfowler.com/bliki/ValueObject.html>
- Robert C. Martin, *Clean Code: A Handbook of Agile Software Craftsmanship*, Prentice Hall, 2008, अध्याय 3, “Functions”।
- Steve McConnell, *Code Complete*, दूसरा संस्करण, Microsoft Press, 2004।
- John Ousterhout, *A Philosophy of Software Design*, Yaknyam Press, 2018।
- William C. Wake, *Refactoring Workbook*, Addison-Wesley, 2003।
- ESLint, “max-params” नियम। <https://eslint.org/docs/latest/rules/max-params>
- Wikipedia, “Code smell”। <https://en.wikipedia.org/wiki/Code_smell>
