---
title: सर्वव्यापी भाषा
slug: सर्वव्यापी-भाषा
category: domain-driven-design
kind: pattern
summary: domain विशेषज्ञों के साथ एक साझा, सटीक शब्दावली बनाएँ और उसे हर जगह उपयोग करें, बातचीत, दस्तावेज़ों, tests, और कोड में।
aliases:
  - सर्वव्यापी भाषा
  - यूबिक्विटस लैंग्वेज
  - डोमेन भाषा
  - साझा भाषा
  - Ubiquitous Language
  - Domain Language
  - Shared Language
tags:
  - domain-modeling
  - collaboration
  - naming
  - strategic-design
related:
  - बाउंडेड-कॉन्टेक्स्ट
  - कॉन्टेक्स्ट-मैप
  - डोमेन-मॉडल
  - इरादा-प्रकट-करने-वाला-इंटरफ़ेस
  - इवेंट-स्टॉर्मिंग
  - वैल्यू-ऑब्जेक्ट
  - एंटी-करप्शन-लेयर
  - कोर-डोमेन
---
# सर्वव्यापी भाषा

## सारांश

एक सर्वव्यापी भाषा एक शब्दावली है जिसे developers और domain विशेषज्ञ साथ बनाते हैं और फिर बिना अनुवाद के उपयोग करते हैं: meetings में, tickets में, test नामों में, और class, method, और event नामों में। जब बातचीत में एक शब्द बदलता है, तो वह कोड में बदलता है, और जब कोड को एक नई अवधारणा चाहिए, तो टीम विशेषज्ञों के साथ उसके लिए शब्द खोजती है। भाषा एक [बाउंडेड कॉन्टेक्स्ट](../बाउंडेड-कॉन्टेक्स्ट/) तक सीमित है, जहाँ हर शब्द का ठीक एक अर्थ है।

## अन्य नाम

डोमेन भाषा (Domain Language), साझा भाषा (Shared Language)। Eric Evans ने *Domain-Driven Design* (2003) में नाम प्रस्तुत किया; कुछ टीमें इसे बस “शब्दकोश” कहती हैं, हालाँकि एक शब्दकोश भाषा का केवल एक artifact है, स्वयं भाषा नहीं।

## उद्देश्य

व्यवसाय अपने काम के बारे में कैसे बात करता है और software उसे कैसे मॉडल करता है, इसके बीच की अनुवाद परत हटाएँ, ताकि ग़लतफ़हमियाँ जल्दी सामने आएँ, मॉडल ईमानदार रहे, और कोड को वे लोग पढ़ और चुनौती दे सकें जो domain को सबसे अच्छी तरह जानते हैं।

## समस्या

फ़िज़ियोथेरेपी क्लिनिकों के एक नेटवर्क के लिए scheduling software बनाने वाली एक टीम की कल्पना करें। क्लिनिक managers *appointments*, *bookings*, *no-shows*, *late cancellations*, और *waitlist* के बारे में बात करते हैं। developers *slots*, *records*, और 0 से 6 मानों वाले एक *status* column के बारे में बात करते हैं। product owner tickets एक तीसरी बोली में लिखता है: “जब उपयोगकर्ता 24h के भीतर slot रद्द करे, तो flag सेट करें ताकि billing उसे उठाए।”

हर बातचीत को एक अनुवादक चाहिए। एक manager कहता है, “एक late reschedule के बाद एक no-show अभी भी शुल्क के लिए एक late cancellation गिना जाता है,” और एक developer को उसे “`slotStart` के 24 घंटों के भीतर `modifiedAt` के साथ status 2 के बाद status 4” पर map करना होता है। उनमें से कुछ अनुवाद ग़लत हैं, और कोई ध्यान नहीं देता क्योंकि managers कोड नहीं पढ़ सकते और developers नीति को पूरी तरह नहीं समझते। bug तीन महीने बाद एक मरीज़ से दो बार शुल्क लेने के रूप में दिखता है।

बदतर, developers के शब्द वास्तविकता से दूर भटकते हैं। कोड में “slot” का मतलब एक therapist के कैलेंडर में एक खुली अवधि और एक booked appointment दोनों है, एक nullable `patientId` पर निर्भर। जब व्यवसाय group sessions माँगता है, जहाँ एक अवधि कई मरीज़ रखती है, तो बदलाव रखने की कोई साफ़ जगह नहीं, क्योंकि कोड में कभी उपलब्धता से अलग एक appointment की अवधारणा नहीं थी। मॉडल एक ऐसी शब्दावली पर बना था जिसे domain ने कभी उपयोग नहीं किया, इसलिए वह उस तरह नहीं बढ़ सकता जैसे domain बढ़ता है।

यही वह समस्या है जिसे सर्वव्यापी भाषा संबोधित करती है: होशियार लोगों के दो समूह जो एक-दूसरे को पूरी तरह नहीं समझ सकते, और एक codebase जो ग़लतफ़हमी को encode करता है।

## संदर्भ और प्रभावी कारक

- **domain विशेषज्ञ और developers अलग तरह सोचते हैं।** विशेषज्ञ नियम, अपवाद, और इतिहास जानते हैं; developers जानते हैं कि software क्या कर सकता है। कोई भी समूह अकेले एक अच्छा मॉडल नहीं बना सकता।
- **अनुवाद हानिपूर्ण है।** हर बार जब एक अवधारणा दूसरे शब्दों में फिर से कही जाती है, बारीकी छूट जाती है। एक श्रृंखला में कई अनुवाद बहुत कुछ खोते हैं।
- **प्राकृतिक भाषा अस्पष्ट है।** वही शब्द ([polysemy](https://en.wikipedia.org/wiki/Polysemy)) sales, billing, और operations के लिए अलग चीज़ों का मतलब हो सकता है। “ग्राहक,” “खाता,” और “ऑर्डर” कुख्यात हैं।
- **कोड अंतिम प्राधिकारी है।** दस्तावेज़ जो भी कहें, चलता सिस्टम वही करता है जो कोड कहता है। अगर कोड अलग शब्द उपयोग करता है, तो कोड का अर्थ डिफ़ॉल्ट रूप से जीतता है।
- **भाषा को विकसित होना चाहिए।** जैसे-जैसे टीम सीखती है, वह बेहतर शब्द और तीक्ष्ण भेद खोजती है। एक जमी हुई शब्दावली मॉडल को जमा देती है।
- **सटीकता प्रयास लेती है।** “सक्रिय” का क्या मतलब है इस पर सहमत होना, और दूसरी स्थितियों का नाम रखना, असहज बातचीत लेता है। उन्हें छोड़ना आज सस्ता और बाद में महँगा है।

## समाधान

मॉडल को एक ऐसी भाषा की रीढ़ बनाएँ जिसे पूरी टीम, विशेषज्ञों सहित, सिस्टम के बारे में हर चीज़ के लिए उपयोग करे। Evans का कहना है कि टीम को टीम के भीतर सभी संचार में और कोड में उस भाषा का निरंतर अभ्यास करने के लिए प्रतिबद्ध होना चाहिए।

व्यवहार में इसका मतलब है:

- **कोड में नाम domain से आते हैं।** classes, methods, events, modules, जहाँ व्यावहारिक हो डेटाबेस tables, और test नाम वे शब्द उपयोग करते हैं जो विशेषज्ञ उपयोग करते हैं। अगर विशेषज्ञ “reschedule” कहते हैं, तो method `reschedule` है, `updateSlot` नहीं।
- **नई अवधारणाओं को नए शब्द मिलते हैं, विशेषज्ञों के साथ सहमत।** जब developers एक ऐसा भेद खोजते हैं जिसका domain ने नाम नहीं रखा (उदाहरण के लिए, उपलब्धता और एक appointment के बीच का अंतर), तो वे एक निजी नाम गढ़ने के बजाय विशेषज्ञों के साथ एक नाम तय करते हैं।
- **भाषा बदलने का मतलब मॉडल बदलना है।** अगर group sessions आने के कारण विशेषज्ञ “appointment” के बजाय “session” कहने लगते हैं, तो वह एक मॉडल बदलाव है, और कोड को मेल खाने के लिए refactor किया जाता है।
- **अस्पष्टता एक संकेत है।** जब एक शब्द का दो चीज़ों से मतलब हो, तो या तो उसे दो शब्दों में विभाजित करें या पहचानें कि आप एक और [बाउंडेड कॉन्टेक्स्ट](../बाउंडेड-कॉन्टेक्स्ट/) में प्रवेश कर रहे हैं।
- **मॉडल को ज़ोर से बोलें।** Evans मॉडल शब्दों में परिदृश्यों पर बात करने की सलाह देते हैं: “जब एक मरीज़ एक rescheduled appointment पर no-show करता है, तो late-cancellation शुल्क लागू होता है।” अटपटे वाक्य अटपटे मॉडल प्रकट करते हैं।

प्रतिभागी हैं:

- **Domain विशेषज्ञ**: वे लोग जो काम करते हैं या उसके स्वामी हैं, और जो मध्यस्थता करते हैं कि शब्दों का क्या मतलब है।
- **Developers**: जो भाषा को एक [डोमेन मॉडल](../डोमेन-मॉडल/) में बदलते हैं और उसकी कमियाँ उजागर करते हैं।
- **मॉडल और उसका कोड**: भाषा का निष्पादन योग्य रूप।
- **सहायक artifacts**: एक छोटा शब्दकोश, diagrams, परिदृश्य उदाहरण, और भाषा में लिखे स्वीकृति tests। वे भाषा का समर्थन करते हैं; वे उसे बोलने की जगह नहीं लेते।

## संरचना

```mermaid
flowchart LR
    Experts[Domain experts] -- "scenarios, rules, terms" --> Talk((Shared conversations))
    Devs[Developers] -- "questions, model sketches" --> Talk
    Talk --> Lang[Ubiquitous Language]
    Lang --> Code[Model and code names]
    Lang --> Tests[Tests and examples]
    Lang --> Docs[Glossary and diagrams]
    Code -- "awkward names reveal gaps" --> Talk
    Tests -- "failing scenarios refine terms" --> Talk
```

भाषा विशेषज्ञों और developers के बीच बातचीत में जन्म लेती है, अक्सर [इवेंट स्टॉर्मिंग](../इवेंट-स्टॉर्मिंग/) जैसी workshops के दौरान। यह कोड, tests, और दस्तावेज़ों में बहती है। कोड में घर्षण (एक method नाम जिसे आप एक विशेषज्ञ को समझा नहीं सकते, एक test परिदृश्य जिस पर विशेषज्ञ विवाद करता है) बातचीत में वापस जाता है, जो भाषा को परिष्कृत करती है। loop वास्तव में कभी समाप्त नहीं होता; मॉडल परिपक्व होने पर यह धीमा होता है।

## उदाहरण

यहाँ टीम के विशेषज्ञों की शब्दावली अपनाने से पहले का scheduling कोड है। यह काम करता है, लेकिन कोई क्लिनिक manager इसे जाँच नहीं सकता।

```typescript
// Before: developer vocabulary
interface Slot {
  id: string;
  therapistId: string;
  start: Date;
  patientId: string | null;
  status: number; // 0 open, 1 booked, 2 moved, 3 canceled, 4 noshow, 5 done, 6 late
}

function updateSlot(slot: Slot, newStatus: number, now: Date): Slot {
  const hoursBefore = (slot.start.getTime() - now.getTime()) / 3_600_000;
  if (newStatus === 3 && hoursBefore < 24) return { ...slot, status: 6 };
  return { ...slot, status: newStatus };
}
```

क्लिनिक managers के साथ कई sessions के बाद, टीम इन शब्दों पर सहमत हुई: एक *availability window* वह समय है जो एक therapist देता है; एक *appointment* उस समय में एक मरीज़ की एक booking है; एक appointment *booked*, *rescheduled*, *canceled*, *attended*, या एक *no-show* हो सकता है; शुरुआत से 24 घंटे से कम पहले एक रद्दीकरण एक *late cancellation* है, जिस पर एक *late-cancellation fee* लगता है। कोड अब ठीक वही कहता है।

```typescript
type AppointmentId = string & { readonly __brand: "AppointmentId" };
type PatientId = string & { readonly __brand: "PatientId" };
type TherapistId = string & { readonly __brand: "TherapistId" };

type AppointmentStatus = "booked" | "canceled" | "lateCanceled" | "attended" | "noShow";

export type AppointmentEvent =
  | { type: "AppointmentRescheduled"; appointmentId: AppointmentId; from: Date; to: Date }
  | { type: "AppointmentCanceled"; appointmentId: AppointmentId; late: boolean }
  | { type: "PatientMarkedNoShow"; appointmentId: AppointmentId }
  | { type: "LateCancellationFeeIncurred"; appointmentId: AppointmentId; patientId: PatientId };

export class CancellationPolicy {
  constructor(private readonly lateWindowHours = 24) {}

  isLateCancellation(startsAt: Date, canceledAt: Date): boolean {
    const hoursNotice = (startsAt.getTime() - canceledAt.getTime()) / 3_600_000;
    return hoursNotice < this.lateWindowHours;
  }
}

export class Appointment {
  private status: AppointmentStatus = "booked";
  private wasRescheduledLate = false;

  constructor(
    readonly id: AppointmentId,
    readonly patientId: PatientId,
    readonly therapistId: TherapistId,
    private startsAt: Date,
  ) {}

  reschedule(to: Date, at: Date, policy: CancellationPolicy): AppointmentEvent[] {
    this.ensureStillBooked();
    const from = this.startsAt;
    this.wasRescheduledLate = policy.isLateCancellation(from, at);
    this.startsAt = to;
    return [{ type: "AppointmentRescheduled", appointmentId: this.id, from, to }];
  }

  cancel(at: Date, policy: CancellationPolicy): AppointmentEvent[] {
    this.ensureStillBooked();
    const late = policy.isLateCancellation(this.startsAt, at);
    this.status = late ? "lateCanceled" : "canceled";
    const events: AppointmentEvent[] = [{ type: "AppointmentCanceled", appointmentId: this.id, late }];
    if (late) events.push(this.lateCancellationFee());
    return events;
  }

  markNoShow(): AppointmentEvent[] {
    this.ensureStillBooked();
    this.status = "noShow";
    const events: AppointmentEvent[] = [{ type: "PatientMarkedNoShow", appointmentId: this.id }];
    // Clinic rule: a no-show after a late reschedule is charged like a late cancellation.
    if (this.wasRescheduledLate) events.push(this.lateCancellationFee());
    return events;
  }

  get currentStatus(): AppointmentStatus {
    return this.status;
  }

  private lateCancellationFee(): AppointmentEvent {
    return { type: "LateCancellationFeeIncurred", appointmentId: this.id, patientId: this.patientId };
  }

  private ensureStillBooked(): void {
    if (this.status !== "booked") {
      throw new Error(`Appointment ${this.id} is ${this.status}, not booked`);
    }
  }
}
```

tests manager के अपने वाक्यों जैसे पढ़ते हैं, इसलिए आप साथ उनसे गुज़र सकते हैं और पूछ सकते हैं, “क्या यह सही है?”

```typescript
import { test } from "node:test";
import assert from "node:assert/strict";

const policy = new CancellationPolicy();
const at = (iso: string) => new Date(iso);

test("a no-show after a late reschedule incurs the late-cancellation fee", () => {
  const appointment = new Appointment(
    "apt-17" as AppointmentId, "pat-4" as PatientId, "thr-2" as TherapistId,
    at("2026-03-10T09:00:00Z"),
  );
  appointment.reschedule(at("2026-03-11T09:00:00Z"), at("2026-03-09T18:00:00Z"), policy);

  const events = appointment.markNoShow();

  assert.deepEqual(events.map((e) => e.type), ["PatientMarkedNoShow", "LateCancellationFeeIncurred"]);
});

test("canceling two days ahead is not a late cancellation", () => {
  const appointment = new Appointment(
    "apt-18" as AppointmentId, "pat-4" as PatientId, "thr-2" as TherapistId,
    at("2026-03-12T09:00:00Z"),
  );
  appointment.cancel(at("2026-03-10T08:00:00Z"), policy);
  assert.equal(appointment.currentStatus, "canceled");
});
```

देखें क्या बदला। जादुई संख्याएँ नामित statuses बन गईं जिन्हें विशेषज्ञ पहचानते हैं। एक नियम जो किसी के दिमाग़ में रहता था (“एक late reschedule के बाद एक no-show एक late cancellation गिना जाता है”) विशेषज्ञों के शब्दों के साथ कोड की एक दृश्यमान पंक्ति बन गया। events को भूतकाल में नाम दिया गया है जैसे क्लिनिक कर्मचारी वर्णन करते हैं कि क्या हुआ, जो उन्हें स्वाभाविक [डोमेन इवेंट](../डोमेन-इवेंट/) बनाता है। और एक availability window का अलग विचार अब अपने आप मॉडल किए जाने के लिए स्वतंत्र है, जो ठीक वही है जिसकी group sessions को ज़रूरत होगी।

## कब उपयोग करें

- आप वास्तविक नियमों और वास्तविक विशेषज्ञों वाले एक domain के लिए एक [डोमेन मॉडल](../डोमेन-मॉडल/) बना रहे हैं, जहाँ नियमों को ग़लत करना महँगा है।
- developers और व्यवसाय एक-दूसरे को ग़लत समझते रहते हैं, या bugs एक ऐसी आवश्यकता तक वापस जाते हैं जिसे “सबने अलग तरह समझा।”
- code review “यह flag वास्तव में क्या मतलब रखता है?” पर अटकता रहता है।
- आप domain-driven design (DDD) कार्य शुरू कर रहे हैं: भाषा पहले आती है, और सामरिक पैटर्न उस पर बनते हैं।
- कई टीमें या विभाग वही शब्द अलग अर्थों के साथ उपयोग करते हैं, और आपको खोजना है कि सीमाएँ कहाँ हैं।

## कब उपयोग न करें

- बोलने लायक किसी व्यावसायिक domain के बिना विशुद्ध रूप से तकनीकी software के लिए (एक संपीड़न library, एक device driver)। इसके बजाय सटीक तकनीकी शब्दावली उपयोग करें; संरेखित होने के लिए कोई domain विशेषज्ञ नहीं।
- सरल CRUD (create, read, update, delete) applications के लिए जहाँ डेटा मॉडल ही domain है और एक [ट्रांज़ैक्शन स्क्रिप्ट](../ट्रांज़ैक्शन-स्क्रिप्ट/) पर्याप्त है। एक हल्का शब्दकोश पर्याप्त है।
- एक उद्यम-व्यापी शब्दकोश के रूप में जो हर विभाग को “ग्राहक” के एक अर्थ पर बाध्य करता है। एक सर्वव्यापी भाषा एक [बाउंडेड कॉन्टेक्स्ट](../बाउंडेड-कॉन्टेक्स्ट/) के अंदर मान्य है; उसे व्यापक बाध्य करना एक फूला हुआ, समझौता किया मॉडल बनाता है।
- जब domain विशेषज्ञों तक बिल्कुल पहुँच न हो। आप अभी भी चीज़ों का अच्छा नाम रख सकते हैं, लेकिन आप अकेले एक साझा भाषा नहीं बना सकते; ईमानदार रहें कि आप अनुमान लगा रहे हैं।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| व्यवसाय और developers के बीच कम ग़लतफ़हमियाँ | domain विशेषज्ञों से निरंतर समय चाहिए, जो अक्सर व्यस्त होते हैं |
| विशेषज्ञ tests और कोड तक पढ़ और चुनौती दे सकते हैं | सटीक शब्दों पर सहमत होना धीमा और राजनीतिक रूप से संवेदनशील हो सकता है |
| मॉडल कमियाँ अटपटे वाक्यों के रूप में, जल्दी, सामने आती हैं | भाषा बदलने पर कोड का नाम बदलने की एक वास्तविक refactoring लागत है |
| नए टीम सदस्य domain और कोड साथ सीखते हैं | domain शब्द तकनीकी शब्दों या framework नामों से टकरा सकते हैं |
| जहाँ शब्दों का अर्थ बदलता है वहाँ संदर्भ सीमाएँ दृश्यमान बनाता है | एक शब्दकोश जिसे कोई बनाए नहीं रखता भटकता है और झूठा विश्वास देता है |

केंद्रीय तनाव सटीकता और प्रयास के बीच है। एक वास्तव में साझा भाषा निरंतर बातचीत, नाम बदलने, और refactoring की माँग करती है, जो सुविधाएँ देने से प्रतिस्पर्धा करती है। जो टीमें शब्दकोश को एक बार लिखने वाला दस्तावेज़ मानती हैं उन्हें लाभ के बिना लागत मिलती है। प्रयास वहाँ लगाएँ जहाँ domain जटिल और मूल्यवान है, आपका [कोर डोमेन](../कोर-डोमेन/), और सहायक क्षेत्रों के लिए एक हल्का स्पर्श स्वीकार करें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **अनुवाद के लिए सुनें।** जब कोई कहता है “वह मूल रूप से एक... है” या “कोड में हम इसे... कहते हैं”, तो आपने एक कमी पाई है।
- **domain मॉडल में नामकरण विवादों में विशेषज्ञों को जीतने दें।** developers तकनीकी नामों (adapters, repositories, controllers) के स्वामी हैं; विशेषज्ञ domain नामों के स्वामी हैं।
- **सामान्य शब्दों पर विशिष्ट शब्द पसंद करें।** `Manager`, `Processor`, `Data`, `Info`, और संख्यात्मक कोड के साथ `Status` चेतावनी संकेत हैं। [इरादा प्रकट करने वाला इंटरफ़ेस](../इरादा-प्रकट-करने-वाला-इंटरफ़ेस/) देखें।
- **स्वीकृति tests भाषा में लिखें।** domain शब्दों में Given/When/Then परिदृश्य एक जीवित शब्दकोश के रूप में भी काम करते हैं जो कोड से दूर नहीं भटक सकता।
- **कोड के बगल में एक छोटा शब्दकोश रखें।** module में एक markdown file, pull requests में समीक्षित, एक wiki पृष्ठ को हराती है जिसे कोई अपडेट नहीं करता।
- **किनारों पर अनुवाद का ध्यान रखें।** दूसरे संदर्भ और बाहरी सिस्टम अपने शब्द उपयोग करेंगे। विदेशी शब्दों को अंदर रिसने देने के बजाय एक [एंटी-करप्शन लेयर](../एंटी-करप्शन-लेयर/) के साथ सीमा पर अनुवाद करें।
- **विभाजित होने वाले शब्दों पर नज़र रखें।** अगर “booking” का front desk पर एक मतलब है और billing में दूसरा, तो वह दो संदर्भों का प्रमाण है, जिसे एक [कॉन्टेक्स्ट मैप](../कॉन्टेक्स्ट-मैप/) को दर्ज करना चाहिए।
- **अंग्रेज़ी बनाम स्थानीय भाषा।** जिन टीमों के विशेषज्ञ दूसरी भाषा बोलते हैं वे कभी-कभी अन्यथा अंग्रेज़ी कोड में domain शब्दों को अनूदित नहीं रखती हैं। अगर यह भाषा को ईमानदार रखता है तो यह ठीक है।

## ज्ञात उपयोग

- एवन्स के *Domain-Driven Design* में अपने उदाहरण, cargo shipping मॉडल सहित, टीम के सीखने पर भाषा को विकसित होते दिखाते हैं।
- व्यवहार-संचालित विकास (BDD) उपकरण जैसे Cucumber domain भाषा में लिखे Gherkin परिदृश्य उपयोग करते हैं, भाषा को निष्पादन योग्य बनाने का एक सामान्य तरीक़ा।
- माइक्रोसॉफ़्ट का microservices के लिए domain विश्लेषण पर मार्गदर्शन हर bounded context की सर्वव्यापी भाषा से शुरू होता है।
- अल्बर्टो Brandolini द्वारा बनाई Event Storming workshops domain events के ज़रिए एक domain की भाषा खोजने के लिए व्यापक रूप से उपयोग होती हैं।

## संबंधित पैटर्न

- [बाउंडेड कॉन्टेक्स्ट](../बाउंडेड-कॉन्टेक्स्ट/): वह सीमा जिसके अंदर एक सर्वव्यापी भाषा लागू होती है; दो अर्थों वाला एक शब्द दो संदर्भों का संकेत देता है।
- [कॉन्टेक्स्ट मैप](../कॉन्टेक्स्ट-मैप/): दिखाता है कि अलग संदर्भों की भाषाएँ कैसे संबंधित हैं और अनुवाद कहाँ होता है।
- [डोमेन मॉडल](../डोमेन-मॉडल/): वह object मॉडल जो भाषा को कोड में व्यक्त करता है।
- [इरादा प्रकट करने वाला इंटरफ़ेस](../इरादा-प्रकट-करने-वाला-इंटरफ़ेस/): operations का नाम उनके अर्थ के लिए रखना, भाषा का कोड-स्तरीय अनुशासन।
- [इवेंट स्टॉर्मिंग](../इवेंट-स्टॉर्मिंग/): भाषा को जल्दी खोजने के लिए एक workshop प्रारूप।
- [वैल्यू ऑब्जेक्ट](../वैल्यू-ऑब्जेक्ट/): छोटी domain अवधारणाओं को नाम देता है जो अन्यथा primitives होतीं।
- [एंटी-करप्शन लेयर](../एंटी-करप्शन-लेयर/): एकीकरण बिंदुओं पर भाषा को विदेशी शब्दावली से बचाता है।
- [कोर डोमेन](../कोर-डोमेन/): जहाँ एक समृद्ध भाषा में निवेश सबसे अधिक फल देता है।

## संदर्भ और आगे पढ़ने के लिए

- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003, अध्याय 2, “Communication and the Use of Language”। <https://www.informit.com/store/domain-driven-design-tackling-complexity-in-the-heart-9780321125217>
- Eric Evans, *Domain-Driven Design Reference: Definitions and Pattern Summaries*, Domain Language, 2015। <https://www.domainlanguage.com/ddd/reference/>
- Martin Fowler, “UbiquitousLanguage”, martinfowler.com, 2006। <https://martinfowler.com/bliki/UbiquitousLanguage.html>
- Vaughn Vernon, *Implementing Domain-Driven Design*, Addison-Wesley, 2013। <https://www.informit.com/store/implementing-domain-driven-design-9780321834577>
- Vaughn Vernon, *Domain-Driven Design Distilled*, Addison-Wesley, 2016। <https://www.informit.com/store/domain-driven-design-distilled-9780134434421>
- Vlad Khononov, *Learning Domain-Driven Design*, O'Reilly, 2021।
- Alberto Brandolini, *Introducing EventStorming*, Leanpub।
- Microsoft, “Use domain analysis to model microservices”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/microservices/model/domain-analysis>
- Wikipedia, “Domain-driven design”। <https://en.wikipedia.org/wiki/Domain-driven_design>
