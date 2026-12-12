---
title: ओनियन आर्किटेक्चर
slug: ओनियन-आर्किटेक्चर
category: architecture
kind: pattern
summary: एक एप्लिकेशन को केंद्र में डोमेन मॉडल के साथ संकेंद्रित वलयों में व्यवस्थित करें, जहाँ हर वलय केवल केंद्र के निकट वलयों पर निर्भर हो सकता है और इन्फ्रास्ट्रक्चर बाहर रहता है।
aliases:
  - अनियन आर्किटेक्चर
  - प्याज़ आर्किटेक्चर
  - Onion Architecture
tags:
  - architecture-style
  - domain-driven-design
  - dependency-inversion
  - testability
related:
  - हेक्सागोनल-आर्किटेक्चर
  - क्लीन-आर्किटेक्चर
  - लेयर्ड-आर्किटेक्चर
  - डोमेन-मॉडल
  - रिपॉज़िटरी
  - एप्लिकेशन-सर्विस
  - डोमेन-सर्विस
  - डिपेंडेंसी-इनवर्ज़न-सिद्धांत
---
# ओनियन आर्किटेक्चर

## सारांश

ओनियन आर्किटेक्चर, जिसका 2008 में Jeffrey Palermo ने वर्णन किया, डोमेन मॉडल को एप्लिकेशन के केंद्र में रखता है और उसे वलयों में लपेटता है: डोमेन सर्विस, फिर एप्लिकेशन सर्विस, फिर यूज़र इंटरफ़ेस, इन्फ्रास्ट्रक्चर और टेस्ट का बाहरी वलय। नियम यह है कि कोड केवल केंद्र के निकट वलयों पर निर्भर हो सकता है। डेटा एक्सेस और दूसरे इन्फ्रास्ट्रक्चर के इंटरफ़ेस भीतरी वलयों में घोषित और बाहरी में लागू होते हैं, इसलिए डेटाबेस वह नींव नहीं जिस पर सब कुछ बैठता है, बल्कि किनारे पर एक विवरण है।

## उद्देश्य

डोमेन मॉडल को इन्फ्रास्ट्रक्चर से स्वतंत्र बनाकर लंबे समय तक चलने वाले बिज़नेस एप्लिकेशन में कपलिंग नियंत्रित करें, ताकि बिज़नेस नियमों को डेटा एक्सेस, यूज़र इंटरफ़ेस, या तीसरे-पक्ष कोड को छुए बिना टेस्ट और बदला जा सके, और ताकि इन्फ्रास्ट्रक्चर को बिज़नेस नियमों को छुए बिना बदला जा सके।

## समस्या

पारंपरिक तीन परतों में बने एक क्लिनिक शेड्यूलिंग सिस्टम की कल्पना करें: ऊपर यूज़र इंटरफ़ेस, बीच में बिज़नेस लॉजिक, नीचे डेटा एक्सेस। बिज़नेस परत डेटा एक्सेस परत को सीधे रेफ़रेंस करती है, क्योंकि उसे अपॉइंटमेंट लोड और सेव करने हैं। समय के साथ, बिज़नेस परत की `Appointment` क्लास ORM की जनरेटेड एंटिटी बन गई, lazy-loaded कलेक्शन और डेटाबेस एनोटेशन के साथ। नियम “एक चिकित्सक के ओवरलैपिंग अपॉइंटमेंट नहीं हो सकते” आंशिक रूप से एक stored procedure में और आंशिक रूप से एक सर्विस मेथड में लागू है, और सर्विस मेथड इसे करने के लिए एक डेटाबेस ट्रांज़ैक्शन खोलता है।

अब क्लिनिक एक पार्टनर के API के ज़रिए ऑनलाइन बुकिंग, एक अलग डेटाबेस पर स्विच, और शेड्यूलिंग नियमों के लिए एक विश्वसनीय टेस्ट सूट चाहता है। इनमें से कुछ भी आसान नहीं। बिज़नेस लॉजिक डेटा एक्सेस प्रोजेक्ट के बिना कंपाइल नहीं हो सकता। टेस्ट को एक डेटाबेस चाहिए। नए डेटाबेस पर जाने का मतलब बिज़नेस परत को फिर से लिखना है, क्योंकि वह पुराने ORM के आसपास आकार ली हुई है।

Palermo का निदान था कि पारंपरिक परतीकरण एक निर्भरता की दिशा ग़लत पाता है। बिज़नेस परत को डेटा एक्सेस पर निर्भर नहीं होना चाहिए; डेटा एक्सेस को बिज़नेस परत पर निर्भर होना चाहिए।

## संदर्भ और प्रभावी कारक

- **डोमेन लंबे समय तक चलने वाली संपत्ति है।** फ़्रेमवर्क, डेटाबेस और यूज़र इंटरफ़ेस तकनीक हर कुछ वर्षों में बदलते हैं; शेड्यूलिंग नियम बने रहते हैं।
- **बिज़नेस नियमों को तेज़, अलग टेस्ट चाहिए।** हर नियम जाँच के लिए एक डेटाबेस चलाना धीमा और नाज़ुक है।
- **इन्फ्रास्ट्रक्चर तक फिर भी पहुँचना होगा।** एप्लिकेशन को डेटा लोड और सेव करना, संदेश भेजना, और बाहरी सर्विस कॉल करनी हैं।
- **टीमों को एक सरल, जाँचने योग्य नियम चाहिए।** “केवल अंदर की ओर निर्भर रहो” को प्रोजेक्ट रेफ़रेंस या lint नियमों से लागू किया जा सकता है।
- **अधिक संरचना, अधिक कोड।** इंटरफ़ेस, मैपिंग और dependency injection सेटअप प्रयास लेते हैं जिसकी भरपाई एक सरल एप्लिकेशन शायद न करे।

## समाधान

कोड को संकेंद्रित वलयों में व्यवस्थित करें और एक नियम लागू करें: **सारी कपलिंग केंद्र की ओर है**।

Palermo के मूल वलय, अंदर से बाहर, ये हैं:

- **डोमेन मॉडल**: बिज़नेस स्टेट और व्यवहार का प्रतिनिधित्व करने वाली एंटिटी और वैल्यू ऑब्जेक्ट। यह एप्लिकेशन में किसी और पर निर्भर नहीं। [डोमेन मॉडल](../डोमेन-मॉडल/) देखें।
- **डोमेन सर्विस**: डोमेन लॉजिक जो किसी एक एंटिटी से संबंधित नहीं, साथ ही वे इंटरफ़ेस जिनकी डोमेन को बाहर से ज़रूरत है, जैसे [रिपॉज़िटरी](../रिपॉज़िटरी/) इंटरफ़ेस। [डोमेन सर्विस](../डोमेन-सर्विस/) देखें।
- **एप्लिकेशन सर्विस**: डोमेन का संचालन करने वाले उपयोग मामले: रिपॉज़िटरी इंटरफ़ेस के ज़रिए aggregates लोड करना, डोमेन लॉजिक कॉल करना, परिणाम सेव करना। [एप्लिकेशन सर्विस](../एप्लिकेशन-सर्विस/) देखें।
- **बाहरी वलय: यूज़र इंटरफ़ेस, इन्फ्रास्ट्रक्चर, टेस्ट**: बाहरी दुनिया को छूने वाली हर चीज़। रिपॉज़िटरी कार्यान्वयन, वेब कंट्रोलर, मैसेज हैंडलर, फ़ाइल और ईमेल एडैप्टर, और टेस्ट सूट सभी यहाँ, साथ-साथ रहते हैं।

अपनी श्रृंखला के तीसरे भाग में, Palermo ने चार मुख्य सिद्धांत सूचीबद्ध किए: एप्लिकेशन एक स्वतंत्र ऑब्जेक्ट मॉडल के आसपास बना है; भीतरी परतें इंटरफ़ेस परिभाषित करती हैं और बाहरी परतें उन्हें लागू करती हैं; कपलिंग की दिशा केंद्र की ओर है; और सारा एप्लिकेशन कोर कोड इन्फ्रास्ट्रक्चर से अलग कंपाइल और चलाया जा सकता है।

तंत्र [डिपेंडेंसी इनवर्ज़न सिद्धांत](../डिपेंडेंसी-इनवर्ज़न-सिद्धांत/) है: एक भीतरी वलय अपनी ज़रूरत का एब्स्ट्रैक्शन परिभाषित करता है, बाहरी वलय कार्यान्वयन देता है, और एक composition root स्टार्टअप पर [dependency injection](https://en.wikipedia.org/wiki/Dependency_injection) के ज़रिए उन्हें जोड़ता है।

पारंपरिक परतीकरण से एक अंतर चूकना आसान है: एक बाहरी वलय अपने अंदर के किसी भी वलय को कॉल कर सकता है, केवल अगले भीतरी वाले को नहीं। एक कंट्रोलर एक डोमेन वैल्यू ऑब्जेक्ट को सीधे उपयोग कर सकता है; जो वह कभी नहीं कर सकता वह है डोमेन को कंट्रोलर पर निर्भर बनाना।

## संरचना

```mermaid
flowchart TB
    subgraph Outer["Outer ring: UI, infrastructure, tests"]
        UI[HTTP controllers]
        Infra[SQL repositories, email sender]
        Tests[Test suite]
        subgraph AppSvc["Application services"]
            Book[BookAppointment]
            subgraph DomSvc["Domain services"]
                Policy[SchedulingPolicy]
                RepoI[[AppointmentRepository interface]]
                subgraph Core["Domain model"]
                    Appt[Appointment, TimeSlot]
                end
            end
        end
    end
    UI --> Book
    Tests --> Book
    Book --> Policy
    Book --> RepoI
    Policy --> Appt
    Infra -. implements .-> RepoI
```

हर नेस्टेड बॉक्स केवल अपने अंदर के बॉक्स को रेफ़र कर सकता है। बाहरी वलय में SQL रिपॉज़िटरी डोमेन सर्विस वलय से एक इंटरफ़ेस लागू करती है; अंदर कुछ भी नहीं जानता कि SQL रिपॉज़िटरी मौजूद है। टेस्ट यूज़र इंटरफ़ेस के साथ बाहरी वलय में बैठते हैं क्योंकि, यूज़र इंटरफ़ेस की तरह, वे एप्लिकेशन को बाहर से चलाते हैं।

## उदाहरण

डोमेन मॉडल अपने बाहर से कोई इम्पोर्ट न रखने वाला सादा TypeScript है।

```typescript
// domain/model.ts
export class TimeSlot {
  constructor(readonly start: Date, readonly end: Date) {
    if (end <= start) throw new Error("A time slot must end after it starts");
  }
  overlaps(other: TimeSlot): boolean {
    return this.start < other.end && other.start < this.end;
  }
  get minutes(): number {
    return (this.end.getTime() - this.start.getTime()) / 60_000;
  }
}

export class Appointment {
  private constructor(
    readonly id: string,
    readonly practitionerId: string,
    readonly patientId: string,
    readonly slot: TimeSlot,
    private _status: "booked" | "canceled",
  ) {}

  static book(id: string, practitionerId: string, patientId: string, slot: TimeSlot): Appointment {
    return new Appointment(id, practitionerId, patientId, slot, "booked");
  }

  static restore(id: string, practitionerId: string, patientId: string, slot: TimeSlot, status: "booked" | "canceled"): Appointment {
    return new Appointment(id, practitionerId, patientId, slot, status);
  }

  get status() { return this._status; }

  cancel(now: Date): void {
    if (this.slot.start.getTime() - now.getTime() < 24 * 3_600_000) throw new Error("Cancellations need 24 hours' notice");
    this._status = "canceled";
  }
}
```

डोमेन सर्विस वलय शेड्यूलिंग नीति और डोमेन को ज़रूरी इंटरफ़ेस रखता है:

```typescript
// domain/services.ts
import { type Appointment, TimeSlot } from "./model.js";

export interface AppointmentRepository {
  findForPractitioner(practitionerId: string, day: Date): Promise<Appointment[]>;
  add(appointment: Appointment): Promise<void>;
}

export class SchedulingPolicy {
  constructor(private readonly openingHour = 8, private readonly closingHour = 18) {}

  check(slot: TimeSlot, existing: readonly Appointment[]): void {
    if (slot.minutes < 15 || slot.minutes > 120) throw new Error("Appointments last 15 to 120 minutes");
    if (slot.start.getUTCHours() < this.openingHour || slot.end.getUTCHours() > this.closingHour) throw new Error("Outside clinic hours");
    const clash = existing.find((a) => a.status === "booked" && a.slot.overlaps(slot));
    if (clash) throw new Error(`Practitioner already booked (appointment ${clash.id})`);
  }
}
```

एप्लिकेशन सर्विस वलय एक उपयोग मामले का संचालन करता है। यह अपनी बाहर-की-ओर ज़रूरतों (सूचनाएँ, ID जनरेशन) को भी इंटरफ़ेस के रूप में परिभाषित करता है:

```typescript
// application/book-appointment.ts
import { Appointment, TimeSlot } from "../domain/model.js";
import { type AppointmentRepository, SchedulingPolicy } from "../domain/services.js";

export interface Notifier { appointmentBooked(appointment: Appointment): Promise<void> }

export class BookAppointment {
  constructor(
    private readonly appointments: AppointmentRepository,
    private readonly policy: SchedulingPolicy,
    private readonly notifier: Notifier,
    private readonly newId: () => string,
  ) {}

  async execute(input: { practitionerId: string; patientId: string; start: string; durationMinutes: number }): Promise<string> {
    const start = new Date(input.start);
    const slot = new TimeSlot(start, new Date(start.getTime() + input.durationMinutes * 60_000));
    const existing = await this.appointments.findForPractitioner(input.practitionerId, start);
    this.policy.check(slot, existing);
    const appointment = Appointment.book(this.newId(), input.practitionerId, input.patientId, slot);
    await this.appointments.add(appointment);
    await this.notifier.appointmentBooked(appointment);
    return appointment.id;
  }
}
```

बाहरी वलय इंटरफ़ेस लागू करता है और सब कुछ जोड़ता है:

```typescript
// infrastructure/sql-appointment-repository.ts
import { Appointment, TimeSlot } from "../domain/model.js";
import type { AppointmentRepository } from "../domain/services.js";

interface Row { id: string; practitioner_id: string; patient_id: string; starts_at: Date; ends_at: Date; status: "booked" | "canceled" }
export interface Db { query<R>(sql: string, params: unknown[]): Promise<R[]> }

export class SqlAppointmentRepository implements AppointmentRepository {
  constructor(private readonly db: Db) {}

  async findForPractitioner(practitionerId: string, day: Date): Promise<Appointment[]> {
    const rows = await this.db.query<Row>(
      "SELECT * FROM appointments WHERE practitioner_id = $1 AND starts_at::date = $2::date",
      [practitionerId, day.toISOString()],
    );
    return rows.map((r) => Appointment.restore(r.id, r.practitioner_id, r.patient_id, new TimeSlot(r.starts_at, r.ends_at), r.status));
  }

  async add(a: Appointment): Promise<void> {
    await this.db.query(
      "INSERT INTO appointments (id, practitioner_id, patient_id, starts_at, ends_at, status) VALUES ($1, $2, $3, $4, $5, $6)",
      [a.id, a.practitionerId, a.patientId, a.slot.start, a.slot.end, a.status],
    );
  }
}

// main.ts (composition root, also in the outer ring)
declare const db: Db;
const bookAppointment = new BookAppointment(
  new SqlAppointmentRepository(db),
  new SchedulingPolicy(8, 18),
  { appointmentBooked: async (a) => console.log(`email patient ${a.patientId} about ${a.id}`) },
  () => crypto.randomUUID(),
);

const id = await bookAppointment.execute({ practitionerId: "dr-okafor", patientId: "p-311", start: "2027-03-02T09:30:00Z", durationMinutes: 30 });
```

(composition root एप्लिकेशन वलय से `BookAppointment` इम्पोर्ट करता है; स्निपेट छोटा रखने के लिए इम्पोर्ट छोड़े गए हैं।) `SchedulingPolicy` के एक यूनिट टेस्ट को कोई सेटअप नहीं चाहिए, और `BookAppointment` के एक टेस्ट को केवल एक दर्जन पंक्तियों की एक इन-मेमोरी `AppointmentRepository` चाहिए।

## कब उपयोग करें

- वास्तविक डोमेन नियमों वाला एक लंबे समय तक चलने वाला बिज़नेस एप्लिकेशन, जहाँ डोमेन वर्तमान फ़्रेमवर्क और डेटाबेस से अधिक जीएगा।
- domain-driven design का अभ्यास करने वाली टीमें जो चाहती हैं कि डोमेन मॉडल स्थायित्व चिंताओं से मुक्त रहे।
- परियोजनाएँ जहाँ आप वलय सीमाओं को यांत्रिक रूप से लागू कर सकते हैं, उदाहरण के लिए अलग पैकेज या प्रोजेक्ट और इम्पोर्ट पर lint नियमों के साथ।
- सिस्टम जहाँ डेटाबेस या बाहरी प्रदाता बदले जाने की संभावना है, या जहाँ टेस्ट को उनके बिना चलना है।

## कब उपयोग न करें

- थोड़े व्यवहार वाले डेटा-केंद्रित CRUD एप्लिकेशन। वलय getters और setters को लपेटेंगे, और वलयों के बीच मैपिंग अधिकांश कोड होगी।
- अल्पकालिक टूल और प्रोटोटाइप।
- जब टीम निर्भरता नियम लागू किए बिना वलयों को फ़ोल्डर की तरह मानती है। यह बिना किसी सुरक्षा के संरचना की लागत पैदा करता है।
- जब आपको केवल अंदर और बाहर विभाजन चाहिए। [हेक्सागोनल आर्किटेक्चर](../हेक्सागोनल-आर्किटेक्चर/) आपको कम निर्धारित परतों के साथ वह देता है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| डोमेन इन्फ्रास्ट्रक्चर के बिना कंपाइल होता और चलता है | अधिक प्रोजेक्ट, इंटरफ़ेस, और मैपिंग कोड |
| इन्फ्रास्ट्रक्चर भीतरी-वलय इंटरफ़ेस के पीछे बदलने योग्य है | स्थायित्व पंक्तियों और डोमेन ऑब्जेक्ट के बीच मैपिंग दोहरावपूर्ण है |
| स्पष्ट, लागू करने योग्य निर्भरता नियम | डोमेन सर्विस और एप्लिकेशन सर्विस के बीच की रेखा पर अक्सर बहस होती है |
| नियमों के टेस्ट तेज़ हैं और डेटाबेस नहीं चाहिए | लापरवाही से डिज़ाइन होने पर रिपॉज़िटरी इंटरफ़ेस सामान्य और रिसने वाले बन सकते हैं |
| ORM को डोमेन मॉडल से बाहर रखता है | सरल CRUD के लिए अति |

केंद्रीय तनाव शुद्धता बनाम व्यावहारिकता है। डोमेन मॉडल को इन्फ्रास्ट्रक्चर से मुक्त रखना दीर्घायु और टेस्ट योग्यता ख़रीदता है, और यह हर दिन मैपिंग कोड और अप्रत्यक्षता की लागत लेता है। वह लागत वहाँ ख़र्च करें जहाँ डोमेन समृद्ध है; सिस्टम के सरल हिस्सों को सरल रहने दें, एक प्याज़-आकार के कोडबेस के भीतर भी।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **नियम को यांत्रिक रूप से लागू करें।** हर वलय को अपने पैकेज या प्रोजेक्ट में रखें, या एक इम्पोर्ट-सीमा lint नियम जोड़ें। केवल कोड समीक्षा नहीं टिकेगी।
- **रिपॉज़िटरी इंटरफ़ेस डोमेन के हैं।** उन्हें टेबल के आसपास नहीं, aggregates और डोमेन प्रश्नों (`findForPractitioner`) के आसपास आकार दें।
- **ORM टाइप को बाहरी वलय में रखें।** रिपॉज़िटरी कार्यान्वयन में पंक्तियों को डोमेन ऑब्जेक्ट से मैप करें, उदाहरण की तरह एक restore-शैली फ़ैक्टरी का उपयोग करके।
- **टेस्ट बाहरी वलय में हैं** लेकिन उन्हें ज़्यादातर भीतरी वलयों को उनके सार्वजनिक इंटरफ़ेस के ज़रिए परखना चाहिए।
- **तीन चचेरे भाइयों में अंतर करें।** Onion भीतरी वलय (डोमेन मॉडल, डोमेन सर्विस, एप्लिकेशन सर्विस) निर्धारित करता है। [हेक्सागोनल आर्किटेक्चर](../हेक्सागोनल-आर्किटेक्चर/) केवल पोर्ट के साथ एक अंदर और एक बाहर निर्धारित करता है। [क्लीन आर्किटेक्चर](../क्लीन-आर्किटेक्चर/) entities, use cases, interface adapters और frameworks नाम देता है, और स्पष्ट इनपुट और आउटपुट सीमाएँ जोड़ता है। तीनों अंदर की ओर निर्भरता नियम साझा करते हैं।

## ज्ञात उपयोग

- Jeffrey Palermo ने 2008 में एक तीन-भाग ब्लॉग श्रृंखला में यह शब्द प्रस्तुत किया और 2013 में एक चौथे भाग, एक पुनरावलोकन, के साथ इसका अनुसरण किया।
- Microsoft का .NET आर्किटेक्चर मार्गदर्शन Onion को Hexagonal और Clean Architecture के साथ एक परिवार के रूप में प्रस्तुत करता है, eShopOnWeb संदर्भ एप्लिकेशन को एक उदाहरण के रूप में।
- कई .NET और Java domain-driven design प्रोजेक्ट टेम्पलेट इस लेआउट का अनुसरण करते हुए समाधानों को Domain, Application और Infrastructure प्रोजेक्ट में व्यवस्थित करते हैं।

## संबंधित पैटर्न

- [हेक्सागोनल आर्किटेक्चर](../हेक्सागोनल-आर्किटेक्चर/): पोर्ट और एडैप्टर के साथ अंदर और बाहर विभाजन; Onion अंदर नामित वलय जोड़ता है।
- [क्लीन आर्किटेक्चर](../क्लीन-आर्किटेक्चर/): एक बाद का संश्लेषण जो Onion के वलयों और निर्भरता नियम को सामान्यीकृत करता है।
- [लेयर्ड आर्किटेक्चर](../लेयर्ड-आर्किटेक्चर/): पारंपरिक शैली जिसकी डेटा एक्सेस निर्भरता को Onion उलटता है।
- [डोमेन मॉडल](../डोमेन-मॉडल/): प्याज़ का केंद्र।
- [रिपॉज़िटरी](../रिपॉज़िटरी/): वह इंटरफ़ेस जिसे डोमेन घोषित करता है और इन्फ्रास्ट्रक्चर लागू करता है।
- [एप्लिकेशन सर्विस](../एप्लिकेशन-सर्विस/): वह वलय जो उपयोग मामलों का संचालन करता है।
- [डोमेन सर्विस](../डोमेन-सर्विस/): एंटिटी में फैले डोमेन लॉजिक को रखता है।
- [डिपेंडेंसी इनवर्ज़न सिद्धांत](../डिपेंडेंसी-इनवर्ज़न-सिद्धांत/): वह सिद्धांत जो अंदर की ओर कपलिंग को संभव बनाता है।

## संदर्भ और आगे पढ़ने के लिए

- Jeffrey Palermo, “The Onion Architecture: part 1”, jeffreypalermo.com, 2008। <https://jeffreypalermo.com/2008/07/the-onion-architecture-part-1/>
- Jeffrey Palermo, “The Onion Architecture: part 2”, jeffreypalermo.com, 2008। <https://jeffreypalermo.com/2008/07/the-onion-architecture-part-2/>
- Jeffrey Palermo, “The Onion Architecture: part 3”, jeffreypalermo.com, 2008। <https://jeffreypalermo.com/2008/08/the-onion-architecture-part-3/>
- Jeffrey Palermo, “Onion Architecture: Part 4 – After Four Years”, jeffreypalermo.com, 2013। <https://jeffreypalermo.com/2013/08/onion-architecture-part-4-after-four-years/>
- Microsoft, “Common web application architectures”, .NET आर्किटेक्चर मार्गदर्शिकाएँ। <https://learn.microsoft.com/en-us/dotnet/architecture/modern-web-apps-azure/common-web-application-architectures>
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003।
- Robert C. Martin, *Clean Architecture: A Craftsman's Guide to Software Structure and Design*, Prentice Hall, 2017। <https://www.informit.com/store/clean-architecture-a-craftsmans-guide-to-software-structure-9780134494166>
- Wikipedia, “Hexagonal architecture (software)”। Onion और Clean Architecture को रूपों के रूप में कवर करता है। <https://en.wikipedia.org/wiki/Hexagonal_architecture_(software)>
