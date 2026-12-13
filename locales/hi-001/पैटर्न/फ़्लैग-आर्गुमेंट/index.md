---
title: फ़्लैग आर्गुमेंट
slug: फ़्लैग-आर्गुमेंट
category: code-smells
kind: code-smell
summary: एक boolean (या समान) parameter जिसका एकमात्र काम एक function को बताना है कि दो में से कौन सा व्यवहार करना है, इसलिए function दो काम करता है और इसके call sites पहेलियों की तरह पढ़ते हैं।
aliases:
  - फ़्लैग आर्गुमेंट
  - ध्वज तर्क
  - बूलियन पैरामीटर
  - बूलियन जाल
  - नियंत्रण कपलिंग
  - Flag Argument
  - Boolean Parameter
  - Boolean Trap
  - Control Coupling
tags:
  - readability
  - api-design
  - refactoring
  - code-quality
related:
  - फ़्लैग-आर्गुमेंट-हटाएँ
  - लंबी-पैरामीटर-सूची
  - कॉम्बिनेटोरियल-विस्फोट
  - कंडीशनल-जटिलता
  - एकल-उत्तरदायित्व-सिद्धांत
  - फ़ीचर-टॉगल
  - पैरामीटर-ऑब्जेक्ट-लाएँ
  - कंडीशनल-को-पॉलीमॉर्फ़िज़्म-से-बदलें
---
# फ़्लैग आर्गुमेंट

## सारांश

एक flag argument एक parameter है, आमतौर पर एक `boolean`, जिसे एक caller यह चुनने के लिए पास करता है कि एक function कौन सा व्यवहार करता है: `sendInvoice(order, true)`, `render(report, false, true)`। Martin Fowler अपनी 2011 “FlagArgument” bliki प्रविष्टि में इसका वर्णन करते हैं, और Robert C. Martin की *Clean Code* इसे एक संकेत मानती है कि एक function एक से अधिक काम करता है। call site यह नहीं कहती कि `true` का क्या मतलब है, और function body एक `if` द्वारा एक नाम साझा करने वाले दो functions में विभाजित है। सामान्य इलाज हर व्यवहार को अपना, स्पष्ट रूप से नामित function देना है।

## लक्षण

- ख़ाली `true`, `false`, या `null` literals वाली call sites जिन्हें आप function खोले बिना नहीं पढ़ सकते: `createUser(data, true, false)`।
- `isX`, `skipY`, `forceZ`, `dryRun`, `silent`, या `mode` नामक parameters जो function के शीर्ष के पास एक बार जाँचे जाते हैं और फिर इसे दो paths में विभाजित करते हैं।
- call sites पर `/* sendEmail */ true` जैसी टिप्पणियाँ, एक अपठनीय signature के लिए एक workaround।
- callers लगभग हमेशा एक literal पास करते हैं, कभी एक variable नहीं। चुनाव कोड लिखते समय ज्ञात है, run time पर नहीं।
- एक function पर कई flags, इसलिए body उनके संयोजनों का परीक्षण करती है और कुछ संयोजन अर्थहीन या निषिद्ध हैं (`preview: true, sendEmail: true`)।
- उसी तरह उपयोग किया एक enum या string parameter (`"full" | "summary"`): वही smell, थोड़ी बेहतर call sites।

## यह नुकसानदेह क्यों है

**call sites अपठनीय हो जाती हैं।** `bookAppointment(patient, slot, true)` call के बारे में सबसे महत्वपूर्ण तथ्य छिपाता है। समीक्षकों को यह जानने के लिए परिभाषा पर कूदना पड़ता है कि `true` का मतलब है “यह एक आपातकाल है, deposit छोड़ें और on-call डॉक्टर को page करें”। ग़लती से दो booleans बदलें और compiler ख़ुश है, क्योंकि दोनों booleans हैं। इसे कभी-कभी “boolean trap” कहा जाता है।

**function दो काम करता है।** एक flag एक घोषणा है कि function के दो काम हैं। हर काम की अपनी preconditions, side effects, और परीक्षण हैं, लेकिन वे एक नाम, एक signature, और एक body साझा करते हैं। एक path में बदलाव दूसरे को जोखिम में डालते हैं, और [एकल उत्तरदायित्व सिद्धांत](../एकल-उत्तरदायित्व-सिद्धांत/) सबसे छोटे पैमाने पर टूटता है।

**API छिपाता है कि क्या संभव है।** एक module के exports ब्राउज़ करने वाला एक पाठक `bookAppointment` देखता है और आपातकाल का उल्लेख करने वाला कुछ नहीं। स्पष्ट functions (`bookRoutineAppointment`, `bookEmergencyAppointment`) उन operations को प्रलेखित करते हैं जिनका module समर्थन करता है।

**flags गुणा होते हैं।** एक बार एक flag मौजूद हो, अगली भिन्नता एक दूसरे flag के रूप में जोड़ना सबसे आसान है। तीन booleans आठ संयोजन देते हैं, जिनमें से अधिकांश का किसी ने परीक्षण नहीं किया। यह है कि कैसे एक flag argument [कॉम्बिनेटोरियल विस्फोट](../कॉम्बिनेटोरियल-विस्फोट/) और [कंडीशनल जटिलता](../कंडीशनल-जटिलता/) में बढ़ता है।

**परीक्षण कठिन होता है।** हर flag function के ज़रिए paths को दोगुना करता है, और हर परीक्षण को उन flags को set करना होता है जो उसकी जाँच के लिए अप्रासंगिक हैं।

**यह caller को callee के आंतरिक भागों से जोड़ता है।** structured design एक parameter को जो किसी अन्य module के काम को निर्देशित करता है [control coupling](https://en.wikipedia.org/wiki/Coupling_(computer_programming)) कहता है। caller को जानना होता है कि function के दो आंतरिक paths हैं और कौन सा मान किसे चुनता है। जब function का लेखक बाद में paths को विभाजित, नाम बदलता, या फिर से क्रमित करता है, हर caller प्रभावित होता है, भले ही उनमें से किसी को implementation की परवाह नहीं। एक स्पष्ट रूप से नामित operation, इसके विपरीत, केवल एक परिणाम का वादा करता है।

## कारण

- **parameter द्वारा पुन: उपयोग।** एक दूसरा व्यवहार पहले जैसा 80 प्रतिशत है, इसलिए मौजूदा function में एक flag जोड़ना एक नया लिखने से सस्ता दिखता है।
- **call sites बदलने का डर।** एक default के साथ एक नया वैकल्पिक parameter मौजूदा callers को compile करता रखता है।
- **operations के बजाय implementation में सोचना।** developer “दो अलग चीज़ें जो business करता है” के बजाय “एक `if` के साथ वही कोड” देखता है।
- **एक call श्रृंखला में एक निर्णय नीचे पास करना।** एक शीर्ष-स्तरीय handler mode जानता है और सही operation एक बार चुनने के बजाय इसे एक boolean के रूप में चार परतों से पिरोता है।
- **generated या framework-थोपे signatures।** कुछ callback और handler आकार एक boolean को ज़बरदस्ती पास करवाते हैं, और आदत उस कोड में फैलती है जिसके पास एक विकल्प है।
- **भाषा आदतें।** नामित arguments के बिना भाषाओं में, स्थितिगत booleans options व्यक्त करने का default तरीका हैं।

## उदाहरण

एक clinic scheduling सर्विस appointments book करती है। आपातकाल deposit छोड़ते हैं, कतार के सामने जाते हैं, और on-call डॉक्टर को page करते हैं। किसी ने एक flag जोड़ा।

```typescript
interface Patient { id: string; name: string; cardOnFile: string | null }
interface Slot { id: string; doctorId: string; startsAt: Date }
interface Appointment { id: string; patientId: string; slotId: string; priority: "routine" | "urgent" }

declare const payments: { holdDeposit(cardToken: string, amountCents: number): Promise<string> };
declare const pager: { page(doctorId: string, message: string): Promise<void> };
declare const appointments: { insert(a: Omit<Appointment, "id">): Promise<Appointment> };

declare const patient: Patient;
declare const slot: Slot;

const DEPOSIT_CENTS = 2500;

export async function bookAppointment(
  patient: Patient,
  slot: Slot,
  emergency: boolean,
  notify = true,
): Promise<Appointment> {
  if (!emergency) {
    if (!patient.cardOnFile) throw new Error("A card on file is required for routine bookings");
    await payments.holdDeposit(patient.cardOnFile, DEPOSIT_CENTS);
  }
  const appointment = await appointments.insert({
    patientId: patient.id,
    slotId: slot.id,
    priority: emergency ? "urgent" : "routine",
  });
  if (emergency && notify) {
    await pager.page(slot.doctorId, `Emergency booking for ${patient.name}`);
  }
  return appointment;
}

// Call sites elsewhere in the codebase
await bookAppointment(patient, slot, false);
await bookAppointment(patient, slot, true);
await bookAppointment(patient, slot, true, false); // what does this one do?
await bookAppointment(patient, slot, false, false); // notify is ignored here
```

अंतिम दो call sites परेशानी दिखाती हैं। चौथी एक `notify` मान पास करती है जिसे function routine bookings के लिए अनदेखा करता है, इसलिए संयोजन अर्थहीन है। तीसरी चुपचाप किसी को page किए बिना एक आपातकाल book करती है; यह एक data import script निकलती है, और call पढ़ने वाला कोई नहीं बता सकता। refactored संस्करण हर operation को अपना नाम देता है और साझा कदम को private रखता है:

```typescript
async function insertAppointment(
  patient: Patient,
  slot: Slot,
  priority: Appointment["priority"],
): Promise<Appointment> {
  return appointments.insert({ patientId: patient.id, slotId: slot.id, priority });
}

export async function bookRoutineAppointment(patient: Patient, slot: Slot): Promise<Appointment> {
  if (!patient.cardOnFile) throw new Error("A card on file is required for routine bookings");
  await payments.holdDeposit(patient.cardOnFile, DEPOSIT_CENTS);
  return insertAppointment(patient, slot, "routine");
}

export async function bookEmergencyAppointment(patient: Patient, slot: Slot): Promise<Appointment> {
  const appointment = await insertAppointment(patient, slot, "urgent");
  await pager.page(slot.doctorId, `Emergency booking for ${patient.name}`);
  return appointment;
}

/** For migrations only: records historical emergency visits without paging anyone. */
export async function importEmergencyAppointment(patient: Patient, slot: Slot): Promise<Appointment> {
  return insertAppointment(patient, slot, "urgent");
}

// Call sites now say what they do
await bookRoutineAppointment(patient, slot);
await bookEmergencyAppointment(patient, slot);
await importEmergencyAppointment(patient, slot);
```

अर्थहीन संयोजन चला गया क्योंकि इसके लिए कोई function नहीं है। हर function के पास अब एक छोटा, ईमानदार परीक्षण suite है: routine bookings को एक card चाहिए और एक deposit रखते हैं, emergency bookings डॉक्टर को page करते हैं, और किसी भी suite को दूसरे की चिंताओं का उल्लेख नहीं करना पड़ता। import path, पहले `true, false` के रूप में छिपा, अब एक नामित operation है एक टिप्पणी के साथ जो बताती है कि यह किसके लिए है, और एक समीक्षक पूछ सकता है कि क्या इसे बिल्कुल मौजूद होना चाहिए।

कभी-कभी boolean वास्तव में data है, operation का चुनाव नहीं। एक web form एक checkbox से `isEmergency` post करता है, और handler को कहीं इस पर branch करना होता है। यह ठीक है: किनारे पर एक बार branch करें और स्पष्ट function call करें।

```typescript
export async function handleBookingRequest(body: { patientId: string; slotId: string; isEmergency: boolean }) {
  const [patient, slot] = await Promise.all([loadPatient(body.patientId), loadSlot(body.slotId)]);
  return body.isEmergency
    ? bookEmergencyAppointment(patient, slot)
    : bookRoutineAppointment(patient, slot);
}

declare function loadPatient(id: string): Promise<Patient>;
declare function loadSlot(id: string): Promise<Slot>;
```

Fowler अपनी bliki प्रविष्टि में यह भेद करते हैं: smell एक flag है जिसे caller व्यवहार चुनने के लिए एक literal के रूप में set करता है। एक boolean जो data से अंदर बहता है, और run time पर तय होता है, उचित रूप से एक मान के रूप में पास किया जा सकता है, हालाँकि जल्दी branch करना, जैसे ऊपर, फिर भी बेहतर पढ़ता है।

## मददगार रीफ़ैक्टरिंग

- [फ़्लैग आर्गुमेंट हटाएँ](../फ़्लैग-आर्गुमेंट-हटाएँ/): प्रत्यक्ष इलाज। flag के हर मान के लिए एक स्पष्ट function बनाएँ, हर call site को मेल खाते function पर ले जाएँ, फिर flag हटाएँ।
- [फ़ंक्शन निकालें](../फ़ंक्शन-निकालें/): साझा चरणों को एक private helper में खींचें ताकि स्पष्ट functions छोटे रहें।
- [कंडीशनल को पॉलीमॉर्फ़िज़्म से बदलें](../कंडीशनल-को-पॉलीमॉर्फ़िज़्म-से-बदलें/): जब flag व्यवहारों का एक परिवार चुनता है जो कई functions में दोहराता है, flag वास्तव में एक type है, और objects जो अपना व्यवहार जानते हैं हर जगह branching हटाते हैं।
- [पैरामीटर ऑब्जेक्ट लाएँ](../पैरामीटर-ऑब्जेक्ट-लाएँ/): जब कई वास्तव में स्वतंत्र options बचते हैं (formatting, pagination, locale), नामित fields वाला एक options object कम से कम call sites को पठनीय बनाता है: `exportReport(report, { includeCharts: true })`।
- [फ़ंक्शन को पैरामीटराइज़ करें](../फ़ंक्शन-को-पैरामीटराइज़-करें/) उलटी दिशा है: यह उन functions को मिलाता है जो केवल एक मान से भिन्न हैं। इसका उपयोग करें जब अंतर data (एक प्रतिशत, एक सीमा) है, व्यवहार नहीं।

## कब उपयोग करें

एक boolean या mode parameter एक उचित विकल्प है जब:

- **मान वास्तव में रन टाइम पर डेटा से बहता है** (एक उपयोगकर्ता का चेकबॉक्स, एक संग्रहीत प्राथमिकता) और फ़ंक्शन का व्यवहार केवल एक छोटे विवरण में भिन्न होता है, जैसे `setVisible(visible)` या `toggleItem(id, checked)`।
- **यह एक बूलियन प्रॉपर्टी के लिए एक सेटर है।** `setEnabled(enabled: boolean)` `enable()` और `disable()` से स्पष्ट है जब कॉलर्स के पास हमेशा एक मान हाथ में होता है।
- **यह एक निम्न-स्तरीय उपयोगिता के लिए एक विकल्प ऑब्जेक्ट में एक नामित फ़ील्ड है**, जैसे `fs.mkdir(path, { recursive: true })`। नामित फ़ील्ड पठनीयता समस्या हटाते हैं, हालाँकि दो-व्यवहार समस्या नहीं।
- **सार्वजनिक एपीआई जमा है** और आप एक प्रमुख संस्करण के बिना फ़ंक्शन नहीं जोड़ सकते। फ़्लैग रखें, स्पष्ट रैपर जोड़ें, और बाद में फ़्लैग को डेप्रिकेट करें।

## कब उपयोग न करें

flag हटाएँ जब:

- callers इसे एक literal `true` या `false` के रूप में पास करते हैं। निर्णय call site पर लिया जाता है, इसलिए इसे वहाँ एक नाम दें।
- दोनों paths की अलग preconditions, side effects, या permissions हैं, जैसे routine और emergency bookings के साथ।
- एक function पर दो या अधिक flags हैं, या कुछ संयोजन अमान्य हैं।
- एक flag को केवल उस एक स्थान तक पहुँचने के लिए कई परतों से पिरोया जाता है जो इसे जाँचता है।
- एक path के परीक्षणों को दूसरे को चलाने के लिए flag को एक अप्रासंगिक मान पर set करना पड़ता है।

## संबंधित पैटर्न

- [फ़्लैग आर्गुमेंट हटाएँ](../फ़्लैग-आर्गुमेंट-हटाएँ/): वह refactoring जो इस smell को ठीक करती है।
- [लंबी पैरामीटर सूची](../लंबी-पैरामीटर-सूची/): flags एक सामान्य कारण हैं कि parameter सूचियाँ बढ़ती हैं, और वे पढ़ने में सबसे कठिन parameters हैं।
- [कॉम्बिनेटोरियल विस्फोट](../कॉम्बिनेटोरियल-विस्फोट/): एक function पर कई flags जो बनते हैं, हर संयोजन के लिए एक path के साथ।
- [कंडीशनल जटिलता](../कंडीशनल-जटिलता/): flags वाले एक function के अंदर branching।
- [एकल उत्तरदायित्व सिद्धांत](../एकल-उत्तरदायित्व-सिद्धांत/): एक flag argument एक function है जो स्वीकार करता है कि इसकी दो ज़िम्मेदारियाँ हैं।
- [फ़ीचर टॉगल](../फ़ीचर-टॉगल/): समान नाम वाली एक अलग चीज़। एक toggle features जारी करने के लिए एक run-time configuration switch है; एक flag argument एक function signature में एक parameter है। एक function के अंदर गहराई से पढ़ा और एक boolean के रूप में इधर-उधर पास किया एक toggle, हालाँकि, flag arguments उत्पन्न कर सकता है।
- [कंडीशनल को पॉलीमॉर्फ़िज़्म से बदलें](../कंडीशनल-को-पॉलीमॉर्फ़िज़्म-से-बदलें/): जब flag वास्तव में एक type code है।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, “FlagArgument”, martinfowler.com, 2011। <https://martinfowler.com/bliki/FlagArgument.html>
- Robert C. Martin, *Clean Code: A Handbook of Agile Software Craftsmanship*, Prentice Hall, 2008। अध्याय 3, “Functions”, flag arguments पर चर्चा करता है।
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018। Remove Flag Argument का वर्णन करता है। <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, refactorings का online catalog। <https://refactoring.com/catalog/>
- Steve McConnell, *Code Complete*, दूसरा संस्करण, Microsoft Press, 2004। routine design और parameter उपयोग को कवर करता है।
- Joshua Bloch, *Effective Java*, तीसरा संस्करण, Addison-Wesley, 2018। boolean parameters पर दो-element enum types की सिफ़ारिश करता है।
- Wikipedia, “Named parameter”। <https://en.wikipedia.org/wiki/Named_parameter>
- Wikipedia, “Coupling (computer programming)”, जो control coupling का वर्णन करता है। <https://en.wikipedia.org/wiki/Coupling_(computer_programming)>
